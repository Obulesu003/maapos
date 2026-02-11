-- ============================================================================
-- KDS Bump RPC: Update item status and auto-complete orders
-- Bypasses RLS by running as SECURITY DEFINER
-- ============================================================================

CREATE OR REPLACE FUNCTION bump_kds_item(
    p_order_id UUID,
    p_item_id UUID,
    p_status TEXT  -- 'preparing', 'ready', or 'pending'
) RETURNS JSONB AS $$
DECLARE
    v_pending_count INT;
BEGIN
    -- Update the item's kds_status
    UPDATE order_items
    SET kds_status = p_status
    WHERE id = p_item_id AND order_id = p_order_id;

    -- If marking as ready, check if ALL items in the order are now ready
    IF p_status = 'ready' THEN
        SELECT COUNT(*) INTO v_pending_count
        FROM order_items
        WHERE order_id = p_order_id AND (kds_status IS NULL OR kds_status != 'ready');

        -- If no pending items remain, mark the order as completed
        IF v_pending_count = 0 THEN
            UPDATE orders
            SET status = 'completed', updated_at = NOW()
            WHERE id = p_order_id;

            -- Free up the table
            UPDATE tables
            SET status = 'vacant', current_order_id = NULL
            WHERE current_order_id = p_order_id;

            RETURN jsonb_build_object('success', true, 'order_completed', true);
        END IF;
    END IF;

    RETURN jsonb_build_object('success', true, 'order_completed', false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
