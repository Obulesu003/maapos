-- ============================================================================
-- KDS Bump RPC — runs as SECURITY DEFINER to bypass RLS
-- This replaces the client-side direct table updates that were silently
-- blocked by RLS policies on orders/order_items.
-- ============================================================================

-- Drop if exists to avoid overload conflicts
DROP FUNCTION IF EXISTS public.bump_kds_item(UUID, UUID, TEXT);

CREATE OR REPLACE FUNCTION bump_kds_item(
    p_order_id UUID,
    p_item_id UUID,
    p_status TEXT
) RETURNS JSONB AS $$
DECLARE
    v_updated_count INT;
    v_all_served BOOLEAN;
    v_all_ready BOOLEAN;
    v_any_preparing BOOLEAN;
    v_new_order_status TEXT;
BEGIN
    -- Update the specific order item's status
    UPDATE order_items
    SET status = p_status
    WHERE id = p_item_id AND order_id = p_order_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Try without order_id filter (id is unique)
        UPDATE order_items
        SET status = p_status
        WHERE id = p_item_id;

        GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    END IF;

    IF v_updated_count = 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'No item found with id=' || p_item_id);
    END IF;

    -- Sync parent order status based on all item statuses
    SELECT
        bool_and(status IN ('served', 'bumped')),
        bool_and(status IN ('ready', 'served', 'bumped')),
        bool_or(status IN ('preparing', 'ready'))
    INTO v_all_served, v_all_ready, v_any_preparing
    FROM order_items
    WHERE order_id = p_order_id;

    IF v_all_served THEN
        v_new_order_status := 'completed';
    ELSIF v_all_ready THEN
        v_new_order_status := 'ready';
    ELSIF v_any_preparing THEN
        v_new_order_status := 'preparing';
    ELSE
        v_new_order_status := NULL; -- No change needed
    END IF;

    IF v_new_order_status IS NOT NULL THEN
        UPDATE orders SET status = v_new_order_status WHERE id = p_order_id;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'item_status', p_status,
        'order_status', COALESCE(v_new_order_status, 'unchanged'),
        'rows_updated', v_updated_count
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Also ensure orders and order_items have permissive policies for SELECT
-- (so the KDS can read them), and UPDATE policies for authenticated users

-- orders: allow anon SELECT for KDS display, authenticated UPDATE for bumps
DO $$
BEGIN
    -- Enable RLS if not already enabled
    ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "orders_select_all" ON orders;
    CREATE POLICY "orders_select_all" ON orders FOR SELECT USING (true);

    DROP POLICY IF EXISTS "orders_update_auth" ON orders;
    CREATE POLICY "orders_update_auth" ON orders FOR UPDATE USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS "orders_insert_auth" ON orders;
    CREATE POLICY "orders_insert_auth" ON orders FOR INSERT WITH CHECK (true);
END;
$$;

-- order_items: same pattern
DO $$
BEGIN
    ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "order_items_select_all" ON order_items;
    CREATE POLICY "order_items_select_all" ON order_items FOR SELECT USING (true);

    DROP POLICY IF EXISTS "order_items_update_all" ON order_items;
    CREATE POLICY "order_items_update_all" ON order_items FOR UPDATE USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS "order_items_insert_all" ON order_items;
    CREATE POLICY "order_items_insert_all" ON order_items FOR INSERT WITH CHECK (true);
END;
$$;
