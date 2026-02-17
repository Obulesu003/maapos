-- Fix recall_kds_order: remove updated_at from order_items UPDATE
-- (order_items table does not have an updated_at column)

DROP FUNCTION IF EXISTS public.recall_kds_order(UUID);
DROP FUNCTION IF EXISTS public.recall_kds_order(UUID, UUID);

CREATE OR REPLACE FUNCTION recall_kds_order(
  p_order_id UUID,
  p_outlet_id UUID DEFAULT '11111111-1111-1111-1111-111111111111'
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
BEGIN
  -- Only recall orders in terminal status
  SELECT id, status INTO v_order
  FROM orders
  WHERE id = p_order_id
    AND outlet_id = p_outlet_id
    AND status IN ('completed', 'served', 'archived');

  IF v_order IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found or not in completed status');
  END IF;

  UPDATE orders SET status = 'preparing', updated_at = now() WHERE id = p_order_id;
  UPDATE order_items SET status = 'preparing' WHERE order_id = p_order_id;

  RETURN jsonb_build_object('success', true, 'order_id', p_order_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
