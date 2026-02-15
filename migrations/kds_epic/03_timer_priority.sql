-- Migration: Kitchen Timer & Priority System (Issue #43)
-- Description: Add TAT targets, priority scoring, and auto-rush functionality

-- Add columns to kitchen_stations
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'kitchen_stations' AND column_name = 'target_tat_minutes') THEN
    ALTER TABLE kitchen_stations ADD COLUMN target_tat_minutes INTEGER DEFAULT 15;
  END IF;
END $$;

-- Add columns to orders
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'orders' AND column_name = 'priority_score') THEN
    ALTER TABLE orders ADD COLUMN priority_score INTEGER DEFAULT 0;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'orders' AND column_name = 'is_rush') THEN
    ALTER TABLE orders ADD COLUMN is_rush BOOLEAN DEFAULT false;
  END IF;
END $$;

-- Create index for priority sorting
CREATE INDEX IF NOT EXISTS idx_orders_priority ON orders(priority_score DESC, created_at ASC);

-- Function to auto-flag orders as rush if >20 minutes old
CREATE OR REPLACE FUNCTION auto_flag_rush_orders()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE orders
  SET is_rush = true
  WHERE status IN ('active', 'preparing')
    AND is_rush = false
    AND created_at < NOW() - INTERVAL '20 minutes';
END;
$$;

-- Trigger to auto-calculate priority score on insert/update
CREATE OR REPLACE FUNCTION calculate_order_priority()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_age_minutes INTEGER;
  v_priority_score INTEGER := 0;
BEGIN
  -- Calculate age in minutes
  v_age_minutes := EXTRACT(EPOCH FROM (NOW() - NEW.created_at)) / 60;

  -- Priority score calculation:
  -- Base: age in minutes
  -- +100 if rush flag is set
  -- +50 for delivery orders
  v_priority_score := v_age_minutes;

  IF NEW.is_rush THEN
    v_priority_score := v_priority_score + 100;
  END IF;

  IF NEW.order_type = 'delivery' THEN
    v_priority_score := v_priority_score + 50;
  END IF;

  NEW.priority_score := v_priority_score;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_calculate_order_priority ON orders;
CREATE TRIGGER trigger_calculate_order_priority
  BEFORE INSERT OR UPDATE ON orders
  FOR EACH ROW
  EXECUTE FUNCTION calculate_order_priority();

-- RPC: Toggle order rush status
CREATE OR REPLACE FUNCTION toggle_order_rush(p_order_id UUID)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_rush BOOLEAN;
BEGIN
  -- Toggle rush status
  UPDATE orders
  SET is_rush = NOT is_rush
  WHERE id = p_order_id
  RETURNING is_rush INTO v_is_rush;

  -- Log event
  INSERT INTO order_events (order_id, event_type, notes)
  VALUES (p_order_id, 'bumped', 'Rush toggled to: ' || v_is_rush);

  RETURN jsonb_build_object(
    'success', true,
    'orderId', p_order_id,
    'isRush', v_is_rush
  );
END;
$$ LANGUAGE plpgsql;

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Timer & priority system migration completed successfully';
END $$;

/*
-- ROLLBACK (uncomment to rollback)
-- DROP FUNCTION IF EXISTS toggle_order_rush(UUID);
-- DROP TRIGGER IF EXISTS trigger_calculate_order_priority ON orders;
-- DROP FUNCTION IF EXISTS calculate_order_priority();
-- DROP FUNCTION IF EXISTS auto_flag_rush_orders();
-- DROP INDEX IF EXISTS idx_orders_priority;
-- ALTER TABLE orders DROP COLUMN IF EXISTS priority_score;
-- ALTER TABLE orders DROP COLUMN IF EXISTS is_rush;
-- ALTER TABLE kitchen_stations DROP COLUMN IF EXISTS target_tat_minutes;
*/
