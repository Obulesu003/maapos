-- FIX KDS BUMP PERMISSIONS
-- The `bump_kds_item` RPC fails because it runs as 'anon'/user (Invoker) 
-- but we revoked direct UPDATE permissions on `order_items`.
-- We must elevate it to SECURITY DEFINER (Run as Owner).

CREATE OR REPLACE FUNCTION bump_kds_item(
  p_order_id UUID,
  p_item_id UUID,
  p_status TEXT
) RETURNS JSONB
SECURITY DEFINER -- Run as Owner to bypass RLS
SET search_path = public
AS $$
DECLARE
    v_updated_item RECORD;
BEGIN
    -- Update the item status
    UPDATE order_items
    SET kds_status = p_status,
        -- Update based on status (simple logic)
        started_at = CASE WHEN p_status = 'preparing' THEN NOW() ELSE started_at END,
        completed_at = CASE WHEN p_status = 'ready' OR p_status = 'served' THEN NOW() ELSE completed_at END
    WHERE id = p_item_id AND order_id = p_order_id
    RETURNING * INTO v_updated_item;

    IF v_updated_item IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'Item not found');
    END IF;

    -- If marking as 'served' (done/archived), check if whole order is done
    -- (Simplified logic from before, ensuring we don't accidentally archive too early)
    IF p_status = 'served' OR p_status = 'bumped' THEN
         IF NOT EXISTS (
             SELECT 1 FROM order_items 
             WHERE order_id = p_order_id AND kds_status NOT IN ('served', 'bumped')
         ) THEN
             UPDATE orders SET status = 'served' WHERE id = p_order_id;
         END IF;
    END IF;

    RETURN jsonb_build_object(
      'success', true, 
      'item', row_to_json(v_updated_item)
    );
END;
$$ LANGUAGE plpgsql;

-- Ensure permissions
GRANT EXECUTE ON FUNCTION bump_kds_item(UUID, UUID, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION bump_kds_item(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION bump_kds_item(UUID, UUID, TEXT) TO service_role;
