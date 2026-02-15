-- Migration: Order Comments System (Issue #44)
-- Description: Add order comments table with mentions support and batch bump operations

-- Create order_comments table
CREATE TABLE IF NOT EXISTS order_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  comment_text TEXT NOT NULL,
  mentions TEXT[] DEFAULT '{}',
  created_by UUID REFERENCES staff(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_order_comments_order_id ON order_comments(order_id);
CREATE INDEX IF NOT EXISTS idx_order_comments_created_at ON order_comments(created_at DESC);

-- Enable RLS
ALTER TABLE order_comments ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "order_comments_select_policy" ON order_comments;
CREATE POLICY "order_comments_select_policy" ON order_comments
  FOR SELECT
  USING (
    order_id IN (
      SELECT id FROM orders WHERE outlet_id IN (
        SELECT outlet_id FROM staff WHERE id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "order_comments_insert_policy" ON order_comments;
CREATE POLICY "order_comments_insert_policy" ON order_comments
  FOR INSERT
  WITH CHECK (
    order_id IN (
      SELECT id FROM orders WHERE outlet_id IN (
        SELECT outlet_id FROM staff WHERE id = auth.uid()
      )
    )
  );

-- RPC: Get order comments
CREATE OR REPLACE FUNCTION get_order_comments(p_order_id UUID)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'commentText', c.comment_text,
      'mentions', c.mentions,
      'createdBy', jsonb_build_object(
        'id', s.id,
        'name', s.name
      ),
      'createdAt', c.created_at
    )
    ORDER BY c.created_at ASC
  ) INTO v_result
  FROM order_comments c
  LEFT JOIN staff s ON c.created_by = s.id
  WHERE c.order_id = p_order_id;

  RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$ LANGUAGE plpgsql;

-- RPC: Add order comment
CREATE OR REPLACE FUNCTION add_order_comment(
  p_order_id UUID,
  p_comment TEXT,
  p_mentions TEXT[] DEFAULT '{}'
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_comment_id UUID;
  v_result JSONB;
BEGIN
  -- Insert comment
  INSERT INTO order_comments (order_id, comment_text, mentions, created_by)
  VALUES (p_order_id, p_comment, p_mentions, auth.uid())
  RETURNING id INTO v_comment_id;

  -- Return the new comment
  SELECT jsonb_build_object(
    'success', true,
    'commentId', v_comment_id,
    'message', 'Comment added successfully'
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- RPC: Batch bump orders (update priority)
CREATE OR REPLACE FUNCTION batch_bump_orders(p_order_ids UUID[])
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated_count INTEGER;
  v_result JSONB;
BEGIN
  -- Update all specified orders to rush
  UPDATE orders
  SET is_rush = true
  WHERE id = ANY(p_order_ids)
    AND status IN ('active', 'preparing');

  GET DIAGNOSTICS v_updated_count = ROW_COUNT;

  -- Log events for each order
  INSERT INTO order_events (order_id, event_type, notes, created_by)
  SELECT
    unnest(p_order_ids),
    'bumped',
    'Batch bumped',
    auth.uid();

  -- Return result
  SELECT jsonb_build_object(
    'success', true,
    'updatedCount', v_updated_count,
    'message', v_updated_count || ' orders bumped'
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Order comments and batch operations migration completed successfully';
END $$;

/*
-- ROLLBACK (uncomment to rollback)
-- DROP FUNCTION IF EXISTS batch_bump_orders(UUID[]);
-- DROP FUNCTION IF EXISTS add_order_comment(UUID, TEXT, TEXT[]);
-- DROP FUNCTION IF EXISTS get_order_comments(UUID);
-- DROP TABLE IF EXISTS order_comments CASCADE;
*/
