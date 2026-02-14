-- FIX KDS MAIN VIEW & ALL PERMISSIONS
-- 1. Create Safe RPC for Active Orders (Main KDS)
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

-- 2. RE-GRANT permissions for ALL KDS RPCs (Just to be safe)
GRANT EXECUTE ON FUNCTION get_active_shop_orders(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_active_shop_orders(UUID) TO anon;
GRANT EXECUTE ON FUNCTION get_active_shop_orders(UUID) TO service_role;

GRANT EXECUTE ON FUNCTION get_kds_history_v2(INT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_kds_history_v2(INT) TO anon;
GRANT EXECUTE ON FUNCTION get_kds_history_v2(INT) TO service_role;

GRANT EXECUTE ON FUNCTION get_kds_stats_history(TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION get_kds_stats_history(TIMESTAMPTZ, TIMESTAMPTZ) TO anon;
GRANT EXECUTE ON FUNCTION get_kds_stats_history(TIMESTAMPTZ, TIMESTAMPTZ) TO service_role;

GRANT EXECUTE ON FUNCTION bump_kds_item(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION bump_kds_item(UUID, UUID, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION bump_kds_item(UUID, UUID, TEXT) TO service_role;
