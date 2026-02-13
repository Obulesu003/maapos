
-- KDS Analytics RPC
-- Returns aggregated stats for charts

CREATE OR REPLACE FUNCTION get_kds_stats_history(
  p_start_date TIMESTAMPTZ,
  p_end_date TIMESTAMPTZ
) RETURNS JSONB AS $$
DECLARE
  v_total_items INT;
  v_avg_prep_seconds NUMERIC;
  v_station_breakdown JSONB;
BEGIN
  -- 1. Total Completed Items in Range
  SELECT COUNT(*) INTO v_total_items
  FROM order_items
  WHERE completed_at >= p_start_date 
  AND completed_at <= p_end_date
  AND kds_status IN ('served', 'ready', 'bumped');

  -- 2. Average Prep Time (completed_at - started_at)
  -- Only counts items that have both timestamps
  SELECT AVG(EXTRACT(EPOCH FROM (completed_at - started_at)))
  INTO v_avg_prep_seconds
  FROM order_items
  WHERE completed_at >= p_start_date 
  AND completed_at <= p_end_date
  AND started_at IS NOT NULL;

  -- 3. Breakdown by Station (using kitchen_station text column for now)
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
