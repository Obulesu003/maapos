-- Fix KDS get_active_shop_orders function to use correct column name
-- The issue: Line 26 uses o.priority but column is actually priority_score

DROP FUNCTION IF EXISTS get_active_shop_orders(UUID);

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
            'priority', CASE
                WHEN o.is_rush THEN 'high'
                WHEN o.priority_score > 50 THEN 'medium'
                ELSE 'normal'
            END,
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
                        'status', COALESCE(i.kds_status, 'pending'),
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
    ORDER BY
        o.is_rush DESC,
        o.priority_score DESC,
        o.created_at ASC;

    RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$ LANGUAGE plpgsql;

-- Also fix get_kds_history_v2 function
DROP FUNCTION IF EXISTS get_kds_history_v2(INT);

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
            'tableNumber', t.name,
            'createdAt', o.created_at,
            'status', o.status,
            'priority', CASE
                WHEN o.is_rush THEN 'high'
                WHEN o.priority_score > 50 THEN 'medium'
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
                WHERE i.order_id = o.id
            )
        )
    ) INTO v_result
    FROM orders o
    LEFT JOIN tables t ON o.table_id = t.id
    WHERE o.status IN ('served', 'completed')
    OR EXISTS (
        SELECT 1 FROM order_items i
        WHERE i.order_id = o.id
        AND i.kds_status IN ('bumped', 'served')
    )
    ORDER BY o.created_at DESC
    LIMIT p_limit;

    RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$ LANGUAGE plpgsql;

-- Grant permissions
GRANT EXECUTE ON FUNCTION get_active_shop_orders(UUID) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION get_kds_history_v2(INT) TO authenticated, anon, service_role;
