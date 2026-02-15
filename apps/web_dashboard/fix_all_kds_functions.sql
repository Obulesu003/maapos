-- Complete KDS Functions Fix
-- Fixes ORDER BY issues and function overloading

-- 1. Fix get_kds_history_v2
DROP FUNCTION IF EXISTS get_kds_history_v2(INT);

CREATE OR REPLACE FUNCTION get_kds_history_v2(p_limit INT DEFAULT 50)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_result JSONB;
BEGIN
    WITH completed_orders AS (
        SELECT
            o.id,
            o.order_number,
            t.name as table_name,
            o.created_at,
            o.status,
            o.is_rush,
            o.priority_score
        FROM orders o
        LEFT JOIN tables t ON o.table_id = t.id
        WHERE o.status IN ('served', 'completed')
        OR EXISTS (
            SELECT 1 FROM order_items i
            WHERE i.order_id = o.id
            AND i.kds_status IN ('bumped', 'served')
        )
        ORDER BY o.created_at DESC
        LIMIT p_limit
    )
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', co.id,
            'orderNumber', co.order_number,
            'tableNumber', co.table_name,
            'createdAt', co.created_at,
            'status', co.status,
            'priority', CASE
                WHEN co.is_rush THEN 'high'
                WHEN co.priority_score > 50 THEN 'medium'
                ELSE 'normal'
            END,
            'items', (
                SELECT jsonb_agg(
                    jsonb_build_object(
                        'id', i.id,
                        'productName', i.product_name,
                        'quantity', i.quantity,
                        'modifiers', COALESCE(i.modifiers, '[]'::jsonb),
                        'notes', i.notes,
                        'station', COALESCE(i.kitchen_station, 'Grill'),
                        'status', COALESCE(i.kds_status, 'pending'),
                        'stationId', i.station_id
                    )
                )
                FROM order_items i
                WHERE i.order_id = co.id
            )
        )
    ) INTO v_result
    FROM completed_orders co;

    RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$ LANGUAGE plpgsql;

-- 2. Fix recall_kds_order (remove overload conflict)
DROP FUNCTION IF EXISTS recall_kds_order(UUID);
DROP FUNCTION IF EXISTS recall_kds_order(UUID, TEXT);

CREATE OR REPLACE FUNCTION recall_kds_order(p_order_id UUID, p_reason TEXT DEFAULT NULL)
RETURNS VOID
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Reset all items in this order to 'pending' to make them visible again
  UPDATE order_items
  SET
    kds_status = 'pending',
    completed_at = NULL
  WHERE order_id = p_order_id;

  -- Also ensure order is active if it was marked served
  UPDATE orders
  SET status = 'active'
  WHERE id = p_order_id AND status IN ('served', 'completed');

  -- Optionally log recall event (if order_events table exists)
  INSERT INTO order_events (order_id, event_type, reason)
  VALUES (p_order_id, 'recalled', p_reason)
  ON CONFLICT DO NOTHING;
END;
$$ LANGUAGE plpgsql;

-- 3. Grant permissions
GRANT EXECUTE ON FUNCTION get_kds_history_v2(INT) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION recall_kds_order(UUID, TEXT) TO authenticated, anon, service_role;
