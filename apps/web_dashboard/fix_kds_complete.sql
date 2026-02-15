-- FIX KDS COMPLETE (Consolidated)
-- Helper to drop functions if they exist with different signatures
DROP FUNCTION IF EXISTS get_active_shop_orders(UUID);
DROP FUNCTION IF EXISTS get_kds_history_v2(INT);
DROP FUNCTION IF EXISTS get_kds_stats_history(TIMESTAMPTZ, TIMESTAMPTZ);
DROP FUNCTION IF EXISTS recall_kds_order(UUID);
DROP FUNCTION IF EXISTS bump_kds_item(UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS get_kds_stats(); -- Legacy

-- 1. Main KDS View (Active Orders)
CREATE OR REPLACE FUNCTION get_active_shop_orders(p_outlet_id UUID DEFAULT NULL)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_result JSONB;
BEGIN
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', o.id,
            'orderNumber', o.order_number,
            'tableNumber', t.name,
            'createdAt', o.created_at,
            'status', o.status,
            'priority', COALESCE(o.priority, 'normal'),
            'notes', o.notes,
            'items', (
                SELECT jsonb_agg(
                    jsonb_build_object(
                        'id', i.id,
                        'productName', i.product_name,
                        'quantity', i.quantity,
                        'modifiers', COALESCE(i.modifiers, '[]'::jsonb),
                        'notes', i.notes,
                        'station', COALESCE(i.kitchen_station, 'Grill'),
                        'status', i.kds_status,
                        'stationId', i.station_id
                    )
                )
                FROM order_items i
                WHERE i.order_id = o.id
            )
        )
    ) INTO v_result
    FROM orders o
    LEFT JOIN tables t ON o.table_id = t.id
    WHERE o.status IN ('active', 'ready')
    AND (p_outlet_id IS NULL OR o.outlet_id = p_outlet_id)
    ORDER BY o.created_at ASC;

    RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$ LANGUAGE plpgsql;

-- 2. KDS History (Recalled/Completed Orders)
CREATE OR REPLACE FUNCTION get_kds_history_v2(p_limit INT DEFAULT 50)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_result JSONB;
BEGIN
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', o.id,
            'orderNumber', o.order_number,
            'tableNumber', t.name, -- Fixed: Join tables for name if needed, or use o.table_number if column exists. Checking schema... usually tables.name via join
            'createdAt', o.created_at,
            'status', o.status,
            'priority', COALESCE(o.priority, 'normal'),
            'items', (
                SELECT jsonb_agg(
                    jsonb_build_object(
                        'id', i.id,
                        'productName', i.product_name,
                        'quantity', i.quantity,
                        'modifiers', COALESCE(i.modifiers, '[]'::jsonb),
                        'notes', i.notes,
                        'station', COALESCE(i.kitchen_station, 'Grill'),
                        'status', i.kds_status,
                        'stationId', i.station_id
                    )
                )
                FROM order_items i
                WHERE i.order_id = o.id
            )
        )
    ) INTO v_result
    FROM orders o
    LEFT JOIN tables t ON o.table_id = t.id
    WHERE EXISTS (
        SELECT 1 FROM order_items i 
        WHERE i.order_id = o.id 
        AND i.kds_status IN ('bumped', 'served')
    )
    ORDER BY o.created_at DESC
    LIMIT p_limit;

    RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$ LANGUAGE plpgsql;

-- 3. Recall Order (Undo Completion)
CREATE OR REPLACE FUNCTION recall_kds_order(p_order_id UUID)
RETURNS VOID 
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Reset all items in this order to 'pending' to make them visible again
  -- Also update recalled_at timestamp if column exists, else just reset status
  UPDATE order_items
  SET 
    kds_status = 'pending',
    completed_at = NULL
  WHERE order_id = p_order_id;
  
  -- Also ensure order is active if it was marked served
  UPDATE orders
  SET status = 'active'
  WHERE id = p_order_id AND status = 'served';
END;
$$ LANGUAGE plpgsql;

-- 4. KDS Stats (Analytics)
CREATE OR REPLACE FUNCTION get_kds_stats_history(
  p_start_date TIMESTAMPTZ,
  p_end_date TIMESTAMPTZ
) RETURNS JSONB 
SECURITY DEFINER
SET search_path = public
AS $$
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
  SELECT AVG(EXTRACT(EPOCH FROM (completed_at - started_at)))
  INTO v_avg_prep_seconds
  FROM order_items
  WHERE completed_at >= p_start_date 
  AND completed_at <= p_end_date
  AND started_at IS NOT NULL;

  -- 3. Breakdown by Station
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
    'total_items', COALESCE(v_total_items, 0),
    'avg_prep_seconds', ROUND(COALESCE(v_avg_prep_seconds, 0), 1),
    'station_breakdown', COALESCE(v_station_breakdown, '{}'::jsonb)
  );
END;
$$ LANGUAGE plpgsql;

-- 5. Bump/Update Item Status
CREATE OR REPLACE FUNCTION bump_kds_item(
  p_order_id UUID,
  p_item_id UUID,
  p_status TEXT
) RETURNS JSONB 
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated_item RECORD;
  v_all_done BOOLEAN;
BEGIN
  -- Update the item status
  UPDATE order_items
  SET 
    kds_status = p_status,
    -- Set timestamps based on status
    started_at = CASE WHEN p_status = 'preparing' AND started_at IS NULL THEN NOW() ELSE started_at END,
    completed_at = CASE WHEN p_status IN ('served', 'bumped', 'ready') THEN NOW() ELSE completed_at END
  WHERE id = p_item_id AND order_id = p_order_id
  RETURNING * INTO v_updated_item;

  IF v_updated_item IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Item not found');
  END IF;

  -- Check if order is fully done
  SELECT NOT EXISTS (
      SELECT 1 FROM order_items 
      WHERE order_id = p_order_id 
      AND kds_status NOT IN ('served', 'bumped') -- Ready still shows on screen usually? If ready is done for KDS, include it.
  ) INTO v_all_done;

  RETURN jsonb_build_object(
    'success', true, 
    'item', row_to_json(v_updated_item),
    'order_completed', v_all_done
  );
END;
$$ LANGUAGE plpgsql;


-- 6. GRANT PERMISSIONS
GRANT EXECUTE ON FUNCTION get_active_shop_orders(UUID) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION get_kds_history_v2(INT) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION recall_kds_order(UUID) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION get_kds_stats_history(TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION bump_kds_item(UUID, UUID, TEXT) TO authenticated, anon, service_role;

