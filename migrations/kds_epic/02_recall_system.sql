-- Migration: Complete Recall System (Issue #40)
-- Description: Add order_events table for audit logging and recall functionality

-- Create order_events table
CREATE TABLE IF NOT EXISTS order_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('recalled', 'bumped', 'ready', 'served', 'cancelled')),
  reason TEXT,
  notes TEXT,
  created_by UUID REFERENCES staff(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_order_events_order_id ON order_events(order_id);
CREATE INDEX IF NOT EXISTS idx_order_events_created_at ON order_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_events_type ON order_events(event_type);

-- Enable RLS
ALTER TABLE order_events ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "order_events_select_policy" ON order_events;
CREATE POLICY "order_events_select_policy" ON order_events
  FOR SELECT
  USING (
    order_id IN (
      SELECT id FROM orders WHERE outlet_id IN (
        SELECT outlet_id FROM staff WHERE id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "order_events_insert_policy" ON order_events;
CREATE POLICY "order_events_insert_policy" ON order_events
  FOR INSERT
  WITH CHECK (
    order_id IN (
      SELECT id FROM orders WHERE outlet_id IN (
        SELECT outlet_id FROM staff WHERE id = auth.uid()
      )
    )
  );

-- RPC: Get KDS History (last 20 completed orders)
CREATE OR REPLACE FUNCTION get_kds_history(p_outlet_id UUID)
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
      'completedAt', o.completed_at,
      'status', o.status,
      'items', (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', i.id,
            'productName', i.product_name,
            'quantity', i.quantity,
            'status', i.kds_status
          )
        )
        FROM order_items i
        WHERE i.order_id = o.id
      )
    )
    ORDER BY o.completed_at DESC
  ) INTO v_result
  FROM orders o
  LEFT JOIN tables t ON o.table_id = t.id
  WHERE o.status = 'completed'
    AND (p_outlet_id IS NULL OR o.outlet_id = p_outlet_id)
  ORDER BY o.completed_at DESC
  LIMIT 20;

  RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$ LANGUAGE plpgsql;

-- RPC: Recall Order
CREATE OR REPLACE FUNCTION recall_kds_order(
  p_order_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
BEGIN
  -- Update order status back to active
  UPDATE orders
  SET status = 'active',
      completed_at = NULL
  WHERE id = p_order_id;

  -- Update all items back to pending
  UPDATE order_items
  SET kds_status = 'pending',
      completed_at = NULL
  WHERE order_id = p_order_id;

  -- Log the recall event
  INSERT INTO order_events (order_id, event_type, reason, created_by)
  VALUES (p_order_id, 'recalled', p_reason, auth.uid());

  -- Return updated order
  SELECT jsonb_build_object(
    'success', true,
    'orderId', p_order_id,
    'message', 'Order recalled successfully'
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Recall system migration completed successfully';
END $$;

/*
-- ROLLBACK (uncomment to rollback)
-- DROP FUNCTION IF EXISTS recall_kds_order(UUID, TEXT);
-- DROP FUNCTION IF EXISTS get_kds_history(UUID);
-- DROP TABLE IF EXISTS order_events CASCADE;
*/
