
-- KDS Migration Script
-- Run this in Supabase SQL Editor to fix the missing schema elements

-- 1. Add missing columns to order_items
ALTER TABLE order_items 
ADD COLUMN IF NOT EXISTS kitchen_station TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS kds_status TEXT DEFAULT 'pending';

-- 2. Create bump_kds_item RPC function
CREATE OR REPLACE FUNCTION bump_kds_item(
  p_order_id UUID,
  p_item_id UUID,
  p_status TEXT
) RETURNS JSONB AS $$
DECLARE
  v_order_status TEXT;
  v_remaining_count INT;
  v_updated_item RECORD;
BEGIN
  -- Update the item status
  UPDATE order_items
  SET kds_status = p_status
  WHERE id = p_item_id AND order_id = p_order_id
  RETURNING * INTO v_updated_item;

  IF v_updated_item IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Item not found');
  END IF;

  -- Check if all items in the order are 'served' (or 'bumped')
  -- We assume 'served' and 'bumped' mean the item is done.
  SELECT COUNT(*) INTO v_remaining_count
  FROM order_items
  WHERE order_id = p_order_id 
  AND kds_status NOT IN ('served', 'bumped', 'ready'); -- Adjust based on what "Done" means for the Order

  -- Ideally, if all items are served, we mark order as completed/served?
  -- For now, we just update the item. The frontend handles Order status logic often.
  -- But let's be smart: If all items are 'served', mark order as 'served'.
  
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

-- 3. Create get_kds_stats RPC function (Optional but good)
CREATE OR REPLACE FUNCTION get_kds_stats()
RETURNS JSONB AS $$
DECLARE
  v_pending INT;
  v_preparing INT;
  v_ready INT;
BEGIN
  SELECT COUNT(*) INTO v_pending FROM order_items WHERE kds_status = 'pending';
  SELECT COUNT(*) INTO v_preparing FROM order_items WHERE kds_status = 'preparing';
  SELECT COUNT(*) INTO v_ready FROM order_items WHERE kds_status = 'ready';
  
  RETURN jsonb_build_object(
    'pending', v_pending,
    'preparing', v_preparing,
    'ready', v_ready
  );
END;
$$ LANGUAGE plpgsql;

-- 4. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_order_items_kds_status ON order_items(kds_status);
CREATE INDEX IF NOT EXISTS idx_order_items_kitchen_station ON order_items(kitchen_station);
