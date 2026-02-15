-- Final fix for KDS function - correct ORDER BY usage with aggregate
DROP FUNCTION IF EXISTS get_active_shop_orders(UUID);

CREATE OR REPLACE FUNCTION get_active_shop_orders(p_outlet_id UUID DEFAULT NULL)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_result JSONB;
BEGIN
    WITH ordered_orders AS (
        SELECT
            o.id,
            o.order_number,
            t.name as table_name,
            o.created_at,
            o.status,
            o.notes,
            o.is_rush,
            o.priority_score
        FROM orders o
        LEFT JOIN tables t ON o.table_id = t.id
        WHERE o.status IN ('active', 'ready')
        AND (p_outlet_id IS NULL OR o.outlet_id = p_outlet_id)
        ORDER BY
            o.is_rush DESC,
            o.priority_score DESC,
            o.created_at ASC
    )
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', oo.id,
            'orderNumber', oo.order_number,
            'tableNumber', oo.table_name,
            'createdAt', oo.created_at,
            'status', oo.status,
            'priority', CASE
                WHEN oo.is_rush THEN 'high'
                WHEN oo.priority_score > 50 THEN 'medium'
                ELSE 'normal'
            END,
            'notes', oo.notes,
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
                WHERE i.order_id = oo.id
            )
        )
    ) INTO v_result
    FROM ordered_orders oo;

    RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION get_active_shop_orders(UUID) TO authenticated, anon, service_role;
