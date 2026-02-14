-- FIX KDS ANALYTICS & RECALL PERMISSIONS
-- The Intelligence Dashboard and Recall history use RPCs that were
-- likely not elevated to SECURITY DEFINER, causing them to return empty data
-- for authenticated users (POS staff) due to RLS restrictions.

-- 1. get_kds_stats_history (Intelligence)
CREATE OR REPLACE FUNCTION get_kds_stats_history(
  p_start_date TIMESTAMPTZ,
  p_end_date TIMESTAMPTZ
) RETURNS JSONB 
SECURITY DEFINER -- Run as Owner to bypass RLS
SET search_path = public
AS $$
DECLARE
  v_total_items INT;
  v_avg_prep_seconds NUMERIC;
  v_station_breakdown JSONB;
BEGIN
  -- 1. Total Completed Items
  SELECT COUNT(*) INTO v_total_items
  FROM order_items
  WHERE completed_at >= p_start_date 
  AND completed_at <= p_end_date
  AND kds_status IN ('served', 'ready', 'bumped');

  -- 2. Average Prep Time
  SELECT AVG(EXTRACT(EPOCH FROM (completed_at - started_at)))
  INTO v_avg_prep_seconds
  FROM order_items
  WHERE completed_at >= p_start_date 
  AND completed_at <= p_end_date
  AND started_at IS NOT NULL;

  -- 3. Station Breakdown
  SELECT jsonb_object_agg(station, count)
  INTO v_station_breakdown
  FROM (
      SELECT kitchen_station as station, COUNT(*) as count
      FROM order_items
      WHERE completed_at >= p_start_date 
      AND completed_at <= p_end_date
      AND kitchen_station IS NOT NULL
      GROUP BY kitchen_station
  ) t;

  RETURN jsonb_build_object(
    'total_items', v_total_items,
    'avg_prep_seconds', ROUND(COALESCE(v_avg_prep_seconds, 0), 1),
    'station_breakdown', COALESCE(v_station_breakdown, '{}'::jsonb)
  );
END;
$$ LANGUAGE plpgsql;

-- 2. recall_kds_order (Recall)
CREATE OR REPLACE FUNCTION recall_kds_order(p_order_id UUID)
RETURNS VOID 
SECURITY DEFINER -- Run as Owner
SET search_path = public
AS $$
BEGIN
  UPDATE order_items
  SET kds_status = 'pending', recalled_at = NOW(), completed_at = NULL
  WHERE order_id = p_order_id;
  
  -- Also update Order if it was marked as served
  UPDATE orders
  SET status = 'active'
  WHERE id = p_order_id AND status = 'served';
END;
$$ LANGUAGE plpgsql;

-- 3. get_kds_stats (Realtime counts)
CREATE OR REPLACE FUNCTION get_kds_stats()
RETURNS JSONB 
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pending INT;
  v_preparing INT;
  v_ready INT;
BEGIN
  SELECT COUNT(*) INTO v_pending FROM order_items WHERE kds_status = 'pending';
  SELECT COUNT(*) INTO v_preparing FROM order_items WHERE kds_status = 'preparing';
  SELECT COUNT(*) INTO v_ready FROM order_items WHERE kds_status = 'ready';
  
  RETURN jsonb_build_object(
    'pending', v_pending,
    'preparing', v_preparing,
    'ready', v_ready
  );
END;
$$ LANGUAGE plpgsql;


-- 4. Grant Permissions
GRANT EXECUTE ON FUNCTION get_kds_stats_history(TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION get_kds_stats_history(TIMESTAMPTZ, TIMESTAMPTZ) TO anon;

GRANT EXECUTE ON FUNCTION recall_kds_order(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION recall_kds_order(UUID) TO anon;

GRANT EXECUTE ON FUNCTION get_kds_stats() TO authenticated;
GRANT EXECUTE ON FUNCTION get_kds_stats() TO anon;
