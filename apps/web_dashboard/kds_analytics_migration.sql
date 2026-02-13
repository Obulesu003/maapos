
-- KDS Analytics Migration Script
-- Adds timestamps for detailed cook time tracking

-- 1. Add Timestamp Columns
ALTER TABLE order_items 
ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ DEFAULT NULL,
ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ DEFAULT NULL;

-- 2. Update bump_kds_item to track time
CREATE OR REPLACE FUNCTION bump_kds_item(
  p_order_id UUID,
  p_item_id UUID,
  p_status TEXT
) RETURNS JSONB AS $$
DECLARE
  v_updated_item RECORD;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  -- Update status AND timestamps logic
  UPDATE order_items
  SET 
    kds_status = p_status,
    -- If moving to preparing, set started_at (if not already set)
    started_at = CASE 
        WHEN p_status = 'preparing' AND started_at IS NULL THEN v_now 
        ELSE started_at 
    END,
    -- If moving to ready/served, set completed_at
    completed_at = CASE 
        WHEN p_status IN ('ready', 'served', 'bumped') AND completed_at IS NULL THEN v_now
        ELSE completed_at 
    END
  WHERE id = p_item_id AND order_id = p_order_id
  RETURNING * INTO v_updated_item;

  IF v_updated_item IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Item not found');
  END IF;

  -- "Mark Order as Served" Logic (from previous migration)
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

-- 3. Create Analytics Index
CREATE INDEX IF NOT EXISTS idx_order_items_started_at ON order_items(started_at);
CREATE INDEX IF NOT EXISTS idx_order_items_completed_at ON order_items(completed_at);
