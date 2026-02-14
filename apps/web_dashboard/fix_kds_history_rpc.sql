-- FIX KDS HISTORY
-- The manual query in api.ts often fails due to RLS on 'orders' or 'order_items' for the 'anon' role.
-- We create a SECURITY DEFINER RPC to safely fetch the last N completed orders.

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
            'tableNumber', o.table_number,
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

GRANT EXECUTE ON FUNCTION get_kds_history_v2(INT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_kds_history_v2(INT) TO anon;
