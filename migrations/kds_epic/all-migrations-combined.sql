-- ============================================================
-- KDS EPIC - COMPLETE DATABASE MIGRATION (FIXED)
-- ============================================================
-- 
-- This file contains ALL 8 migrations for the KDS System Enhancement Epic
-- Fixed: Column name references (kitchen_station vs kitchen_station_id)
--
-- INSTRUCTIONS:
-- 1. Open Supabase SQL Editor: https://app.supabase.com/project/_/sql
-- 2. Copy this ENTIRE file
-- 3. Paste into SQL Editor
-- 4. Click "Run" (or press Ctrl+Enter)
-- 5. Wait for completion (may take 30-60 seconds)
--
-- SAFE TO RUN:
-- - Uses IF NOT EXISTS checks
-- - Won't duplicate tables
-- - Won't lose existing data
--
-- Migration: Multi-Tenancy Foundation (Issue #38)
-- Description: Add outlet_id columns and RLS policies for multi-outlet support

-- Add outlet_id to orders table if not exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'orders' AND column_name = 'outlet_id') THEN
    ALTER TABLE orders ADD COLUMN outlet_id UUID REFERENCES outlets(id);

    -- Update existing orders to have outlet_id from staff
    UPDATE orders o
    SET outlet_id = s.outlet_id
    FROM staff s
    WHERE o.staff_id = s.id AND o.outlet_id IS NULL;
  END IF;
END $$;

-- Add outlet_id to kitchen_stations if not exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'kitchen_stations' AND column_name = 'outlet_id') THEN
    ALTER TABLE kitchen_stations ADD COLUMN outlet_id UUID REFERENCES outlets(id);
  END IF;
END $$;

-- Create RLS policies for orders (outlet-scoped)
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "orders_select_policy" ON orders;
CREATE POLICY "orders_select_policy" ON orders
  FOR SELECT
  USING (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "orders_insert_policy" ON orders;
CREATE POLICY "orders_insert_policy" ON orders
  FOR INSERT
  WITH CHECK (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "orders_update_policy" ON orders;
CREATE POLICY "orders_update_policy" ON orders
  FOR UPDATE
  USING (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

-- Create RLS policies for order_items
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "order_items_select_policy" ON order_items;
CREATE POLICY "order_items_select_policy" ON order_items
  FOR SELECT
  USING (
    order_id IN (
      SELECT id FROM orders WHERE outlet_id IN (
        SELECT outlet_id FROM staff WHERE id = auth.uid()
      )
    )
  );

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_orders_outlet_id ON orders(outlet_id);
CREATE INDEX IF NOT EXISTS idx_orders_outlet_status ON orders(outlet_id, status);

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Multi-tenancy migration completed successfully';
END $$;

/*
-- ROLLBACK (uncomment to rollback)
-- DROP POLICY IF EXISTS "orders_select_policy" ON orders;
-- DROP POLICY IF EXISTS "orders_insert_policy" ON orders;
-- DROP POLICY IF EXISTS "orders_update_policy" ON orders;
-- DROP POLICY IF EXISTS "order_items_select_policy" ON order_items;
-- DROP INDEX IF EXISTS idx_orders_outlet_id;
-- DROP INDEX IF EXISTS idx_orders_outlet_status;
-- ALTER TABLE orders DROP COLUMN IF EXISTS outlet_id;
-- ALTER TABLE kitchen_stations DROP COLUMN IF EXISTS outlet_id;
*/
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
-- Migration: Enhanced Analytics (Issue #45)
-- Description: Add comprehensive KDS analytics with efficiency tracking and hourly breakdown

-- RPC: Get KDS Analytics
CREATE OR REPLACE FUNCTION get_kds_analytics(
  p_outlet_id UUID,
  p_start_date TIMESTAMPTZ DEFAULT NULL,
  p_end_date TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
  v_total_items INTEGER;
  v_completed_orders INTEGER;
  v_on_time_orders INTEGER;
  v_total_orders INTEGER;
  v_avg_prep_seconds NUMERIC;
  v_efficiency_percent NUMERIC;
  v_hourly_data JSONB;
  v_station_breakdown JSONB;
  v_start TIMESTAMPTZ;
  v_end TIMESTAMPTZ;
BEGIN
  -- Default to today if dates not provided
  v_start := COALESCE(p_start_date, CURRENT_DATE);
  v_end := COALESCE(p_end_date, CURRENT_DATE + INTERVAL '1 day');

  -- Total items prepared
  SELECT COUNT(*)
  INTO v_total_items
  FROM order_items oi
  JOIN orders o ON oi.order_id = o.id
  WHERE o.outlet_id = p_outlet_id
    AND oi.kds_status = 'ready'
    AND oi.completed_at BETWEEN v_start AND v_end;

  -- Completed orders count
  SELECT COUNT(*)
  INTO v_completed_orders
  FROM orders
  WHERE outlet_id = p_outlet_id
    AND status = 'completed'
    AND completed_at BETWEEN v_start AND v_end;

  -- Total orders for efficiency calculation
  SELECT COUNT(*)
  INTO v_total_orders
  FROM orders
  WHERE outlet_id = p_outlet_id
    AND status IN ('completed', 'active', 'preparing')
    AND created_at BETWEEN v_start AND v_end;

  -- On-time orders (completed within TAT target)
  SELECT COUNT(*)
  INTO v_on_time_orders
  FROM orders o
  WHERE o.outlet_id = p_outlet_id
    AND o.status = 'completed'
    AND o.completed_at BETWEEN v_start AND v_end
    AND EXTRACT(EPOCH FROM (o.completed_at - o.created_at)) / 60 <= (
      SELECT COALESCE(MIN(ks.target_tat_minutes), 15)
      FROM order_items oi
      JOIN kitchen_stations ks ON oi.kitchen_station = ks.name
      WHERE oi.order_id = o.id
    );

  -- Average prep time in seconds
  SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (oi.completed_at - oi.created_at))), 0)
  INTO v_avg_prep_seconds
  FROM order_items oi
  JOIN orders o ON oi.order_id = o.id
  WHERE o.outlet_id = p_outlet_id
    AND oi.kds_status = 'ready'
    AND oi.completed_at BETWEEN v_start AND v_end;

  -- Calculate efficiency percentage
  IF v_total_orders > 0 THEN
    v_efficiency_percent := ROUND((v_on_time_orders::NUMERIC / v_total_orders::NUMERIC) * 100, 1);
  ELSE
    v_efficiency_percent := 0;
  END IF;

  -- Hourly data breakdown
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'hour', hour_value,
      'orders', order_count,
      'items', item_count,
      'avgPrepSeconds', ROUND(avg_prep, 0)
    )
    ORDER BY hour_value
  ), '[]'::jsonb)
  INTO v_hourly_data
  FROM (
    SELECT
      EXTRACT(HOUR FROM o.created_at)::INTEGER AS hour_value,
      COUNT(DISTINCT o.id) AS order_count,
      COUNT(oi.id) AS item_count,
      COALESCE(AVG(EXTRACT(EPOCH FROM (oi.completed_at - oi.created_at))), 0) AS avg_prep
    FROM orders o
    LEFT JOIN order_items oi ON o.id = oi.order_id AND oi.kds_status = 'ready'
    WHERE o.outlet_id = p_outlet_id
      AND o.created_at BETWEEN v_start AND v_end
    GROUP BY hour_value
  ) hourly;

  -- Station breakdown
  SELECT COALESCE(jsonb_object_agg(
    station_name,
    jsonb_build_object(
      'total', total_items,
      'completed', completed_items,
      'avgSeconds', ROUND(avg_seconds, 0)
    )
  ), '{}'::jsonb)
  INTO v_station_breakdown
  FROM (
    SELECT
      COALESCE(ks.name, 'Unknown') AS station_name,
      COUNT(oi.id) AS total_items,
      COUNT(oi.id) FILTER (WHERE oi.kds_status = 'ready') AS completed_items,
      COALESCE(AVG(EXTRACT(EPOCH FROM (oi.completed_at - oi.created_at))) FILTER (WHERE oi.kds_status = 'ready'), 0) AS avg_seconds
    FROM order_items oi
    JOIN orders o ON oi.order_id = o.id
    LEFT JOIN kitchen_stations ks ON oi.kitchen_station = ks.name
    WHERE o.outlet_id = p_outlet_id
      AND o.created_at BETWEEN v_start AND v_end
    GROUP BY station_name
  ) stations;

  -- Build final result
  v_result := jsonb_build_object(
    'totalItems', v_total_items,
    'completedOrders', v_completed_orders,
    'onTimeOrders', v_on_time_orders,
    'avgPrepSeconds', ROUND(v_avg_prep_seconds, 0),
    'efficiencyPercent', v_efficiency_percent,
    'hourlyData', v_hourly_data,
    'stationBreakdown', v_station_breakdown
  );

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Enhanced analytics migration completed successfully';
END $$;

/*
-- ROLLBACK (uncomment to rollback)
-- DROP FUNCTION IF EXISTS get_kds_analytics(UUID, TIMESTAMPTZ, TIMESTAMPTZ);
*/
-- Migration: Alert System (Issue #46)
-- Description: Add configurable alert system for TAT, efficiency, and queue monitoring

-- Create alert_configs table
CREATE TABLE IF NOT EXISTS alert_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type TEXT NOT NULL CHECK (alert_type IN ('tat_exceeded', 'low_efficiency', 'queue_depth', 'item_stuck')),
  threshold_value NUMERIC NOT NULL,
  is_enabled BOOLEAN DEFAULT true,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create alert_events table
CREATE TABLE IF NOT EXISTS alert_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type TEXT NOT NULL,
  triggered_value NUMERIC,
  message TEXT NOT NULL,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_alert_configs_outlet ON alert_configs(outlet_id);
CREATE INDEX IF NOT EXISTS idx_alert_configs_type ON alert_configs(alert_type);
CREATE INDEX IF NOT EXISTS idx_alert_events_outlet ON alert_events(outlet_id);
CREATE INDEX IF NOT EXISTS idx_alert_events_created_at ON alert_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alert_events_type ON alert_events(alert_type);

-- Enable RLS
ALTER TABLE alert_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE alert_events ENABLE ROW LEVEL SECURITY;

-- RLS Policies for alert_configs
DROP POLICY IF EXISTS "alert_configs_select_policy" ON alert_configs;
CREATE POLICY "alert_configs_select_policy" ON alert_configs
  FOR SELECT
  USING (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "alert_configs_insert_policy" ON alert_configs;
CREATE POLICY "alert_configs_insert_policy" ON alert_configs
  FOR INSERT
  WITH CHECK (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "alert_configs_update_policy" ON alert_configs;
CREATE POLICY "alert_configs_update_policy" ON alert_configs
  FOR UPDATE
  USING (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

-- RLS Policies for alert_events
DROP POLICY IF EXISTS "alert_events_select_policy" ON alert_events;
CREATE POLICY "alert_events_select_policy" ON alert_events
  FOR SELECT
  USING (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "alert_events_insert_policy" ON alert_events;
CREATE POLICY "alert_events_insert_policy" ON alert_events
  FOR INSERT
  WITH CHECK (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

-- RPC: Check and trigger alerts
CREATE OR REPLACE FUNCTION check_alerts(p_outlet_id UUID)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_config RECORD;
  v_tat_avg NUMERIC;
  v_efficiency NUMERIC;
  v_queue_depth INTEGER;
  v_stuck_items INTEGER;
  v_alerts_triggered INTEGER := 0;
  v_result JSONB;
BEGIN
  -- Loop through active alert configs
  FOR v_config IN
    SELECT * FROM alert_configs
    WHERE outlet_id = p_outlet_id AND is_enabled = true
  LOOP
    CASE v_config.alert_type
      -- Check TAT threshold (average prep time in minutes)
      WHEN 'tat_exceeded' THEN
        SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (oi.completed_at - oi.created_at)) / 60), 0)
        INTO v_tat_avg
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        WHERE o.outlet_id = p_outlet_id
          AND oi.kds_status = 'ready'
          AND oi.completed_at > NOW() - INTERVAL '1 hour';

        IF v_tat_avg > v_config.threshold_value THEN
          INSERT INTO alert_events (alert_type, triggered_value, message, outlet_id)
          VALUES (
            'tat_exceeded',
            v_tat_avg,
            'Average TAT exceeded: ' || ROUND(v_tat_avg, 1) || ' minutes (threshold: ' || v_config.threshold_value || ')',
            p_outlet_id
          );
          v_alerts_triggered := v_alerts_triggered + 1;
        END IF;

      -- Check efficiency threshold
      WHEN 'low_efficiency' THEN
        SELECT
          CASE
            WHEN COUNT(*) > 0 THEN
              ROUND((COUNT(*) FILTER (WHERE EXTRACT(EPOCH FROM (completed_at - created_at)) / 60 <= 15)::NUMERIC / COUNT(*)::NUMERIC) * 100, 1)
            ELSE 100
          END
        INTO v_efficiency
        FROM orders
        WHERE outlet_id = p_outlet_id
          AND status = 'completed'
          AND completed_at > NOW() - INTERVAL '1 hour';

        IF v_efficiency < v_config.threshold_value THEN
          INSERT INTO alert_events (alert_type, triggered_value, message, outlet_id)
          VALUES (
            'low_efficiency',
            v_efficiency,
            'Low efficiency detected: ' || v_efficiency || '% (threshold: ' || v_config.threshold_value || '%)',
            p_outlet_id
          );
          v_alerts_triggered := v_alerts_triggered + 1;
        END IF;

      -- Check queue depth
      WHEN 'queue_depth' THEN
        SELECT COUNT(*)
        INTO v_queue_depth
        FROM orders
        WHERE outlet_id = p_outlet_id
          AND status IN ('active', 'preparing');

        IF v_queue_depth > v_config.threshold_value THEN
          INSERT INTO alert_events (alert_type, triggered_value, message, outlet_id)
          VALUES (
            'queue_depth',
            v_queue_depth,
            'Queue depth exceeded: ' || v_queue_depth || ' orders (threshold: ' || v_config.threshold_value || ')',
            p_outlet_id
          );
          v_alerts_triggered := v_alerts_triggered + 1;
        END IF;

      -- Check stuck items (pending for too long)
      WHEN 'item_stuck' THEN
        SELECT COUNT(*)
        INTO v_stuck_items
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        WHERE o.outlet_id = p_outlet_id
          AND oi.kds_status = 'pending'
          AND oi.created_at < NOW() - (v_config.threshold_value || ' minutes')::INTERVAL;

        IF v_stuck_items > 0 THEN
          INSERT INTO alert_events (alert_type, triggered_value, message, outlet_id)
          VALUES (
            'item_stuck',
            v_stuck_items,
            v_stuck_items || ' items stuck in pending for > ' || v_config.threshold_value || ' minutes',
            p_outlet_id
          );
          v_alerts_triggered := v_alerts_triggered + 1;
        END IF;
    END CASE;
  END LOOP;

  -- Return result
  v_result := jsonb_build_object(
    'success', true,
    'alertsTriggered', v_alerts_triggered,
    'message', v_alerts_triggered || ' alerts triggered'
  );

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- RPC: Get recent alerts
CREATE OR REPLACE FUNCTION get_recent_alerts(
  p_outlet_id UUID,
  p_limit INTEGER DEFAULT 20
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
BEGIN
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', id,
      'alertType', alert_type,
      'triggeredValue', triggered_value,
      'message', message,
      'createdAt', created_at
    )
    ORDER BY created_at DESC
  ), '[]'::jsonb)
  INTO v_result
  FROM (
    SELECT *
    FROM alert_events
    WHERE outlet_id = p_outlet_id
    ORDER BY created_at DESC
    LIMIT p_limit
  ) recent;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Alert system migration completed successfully';
END $$;

/*
-- ROLLBACK (uncomment to rollback)
-- DROP FUNCTION IF EXISTS get_recent_alerts(UUID, INTEGER);
-- DROP FUNCTION IF EXISTS check_alerts(UUID);
-- DROP TABLE IF EXISTS alert_events CASCADE;
-- DROP TABLE IF EXISTS alert_configs CASCADE;
*/
-- Migration: Prep Time Predictions (Issue #47 Stream A)
-- Description: Add prep time history tracking and prediction system

-- Create prep_time_history table
CREATE TABLE IF NOT EXISTS prep_time_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  station_id UUID REFERENCES kitchen_stations(id) ON DELETE SET NULL,
  prep_seconds INTEGER NOT NULL,
  quantity INTEGER DEFAULT 1,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_prep_time_product ON prep_time_history(product_id);
CREATE INDEX IF NOT EXISTS idx_prep_time_station ON prep_time_history(station_id);
CREATE INDEX IF NOT EXISTS idx_prep_time_created_at ON prep_time_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_prep_time_outlet ON prep_time_history(outlet_id);

-- Enable RLS
ALTER TABLE prep_time_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "prep_time_history_select_policy" ON prep_time_history;
CREATE POLICY "prep_time_history_select_policy" ON prep_time_history
  FOR SELECT
  USING (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "prep_time_history_insert_policy" ON prep_time_history;
CREATE POLICY "prep_time_history_insert_policy" ON prep_time_history
  FOR INSERT
  WITH CHECK (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

-- Function to record prep time when item is completed
CREATE OR REPLACE FUNCTION record_prep_time()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_outlet_id UUID;
BEGIN
  -- Only record when status changes to 'ready'
  IF NEW.kds_status = 'ready' AND (OLD.kds_status IS NULL OR OLD.kds_status != 'ready') THEN
    -- Get outlet_id from order
    SELECT outlet_id INTO v_outlet_id
    FROM orders
    WHERE id = NEW.order_id;

    -- Record prep time
    INSERT INTO prep_time_history (
      product_id,
      station_id,
      prep_seconds,
      quantity,
      outlet_id
    )
    VALUES (
      NEW.product_id,
      NEW.station_id,
      EXTRACT(EPOCH FROM (NEW.completed_at - NEW.created_at))::INTEGER,
      NEW.quantity,
      v_outlet_id
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger to auto-record prep times
DROP TRIGGER IF EXISTS trigger_record_prep_time ON order_items;
CREATE TRIGGER trigger_record_prep_time
  AFTER UPDATE ON order_items
  FOR EACH ROW
  EXECUTE FUNCTION record_prep_time();

-- RPC: Get prep time estimate
CREATE OR REPLACE FUNCTION get_prep_time_estimate(
  p_product_id UUID,
  p_station_id UUID DEFAULT NULL,
  p_quantity INTEGER DEFAULT 1
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_avg_seconds NUMERIC;
  v_sample_count INTEGER;
  v_confidence TEXT;
  v_estimated_seconds INTEGER;
  v_result JSONB;
BEGIN
  -- Get average prep time from last 30 days or 50 samples (whichever comes first)
  SELECT
    AVG(prep_seconds / quantity) * p_quantity,
    COUNT(*)
  INTO v_avg_seconds, v_sample_count
  FROM (
    SELECT prep_seconds, quantity
    FROM prep_time_history
    WHERE product_id = p_product_id
      AND (p_station_id IS NULL OR station_id = p_station_id)
      AND created_at > NOW() - INTERVAL '30 days'
    ORDER BY created_at DESC
    LIMIT 50
  ) recent_history;

  -- Round to nearest integer
  v_estimated_seconds := ROUND(COALESCE(v_avg_seconds, 0))::INTEGER;

  -- Determine confidence level based on sample count
  IF v_sample_count >= 10 THEN
    v_confidence := 'high';
  ELSIF v_sample_count >= 5 THEN
    v_confidence := 'medium';
  ELSIF v_sample_count >= 3 THEN
    v_confidence := 'low';
  ELSE
    v_confidence := 'none';
    -- Use default estimate if no history (5 minutes per item)
    IF v_estimated_seconds = 0 THEN
      v_estimated_seconds := 300 * p_quantity;
    END IF;
  END IF;

  -- Build result
  v_result := jsonb_build_object(
    'estimatedSeconds', v_estimated_seconds,
    'confidence', v_confidence,
    'sampleCount', COALESCE(v_sample_count, 0)
  );

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- RPC: Get prep time trends
CREATE OR REPLACE FUNCTION get_prep_time_trends(
  p_product_id UUID,
  p_days INTEGER DEFAULT 7
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
BEGIN
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'date', day_date,
      'avgSeconds', ROUND(avg_seconds, 0),
      'count', prep_count
    )
    ORDER BY day_date
  ), '[]'::jsonb)
  INTO v_result
  FROM (
    SELECT
      DATE(created_at) AS day_date,
      AVG(prep_seconds / quantity) AS avg_seconds,
      COUNT(*) AS prep_count
    FROM prep_time_history
    WHERE product_id = p_product_id
      AND created_at > NOW() - (p_days || ' days')::INTERVAL
    GROUP BY day_date
  ) daily_trends;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Prep time predictions migration completed successfully';
END $$;

/*
-- ROLLBACK (uncomment to rollback)
-- DROP FUNCTION IF EXISTS get_prep_time_trends(UUID, INTEGER);
-- DROP FUNCTION IF EXISTS get_prep_time_estimate(UUID, UUID, INTEGER);
-- DROP TRIGGER IF EXISTS trigger_record_prep_time ON order_items;
-- DROP FUNCTION IF EXISTS record_prep_time();
-- DROP TABLE IF EXISTS prep_time_history CASCADE;
*/
-- Migration: Kitchen Staff System (Issue #47 Stream B)
-- Description: Add kitchen staff tracking, performance metrics, and leaderboard

-- Create kitchen_staff table
CREATE TABLE IF NOT EXISTS kitchen_staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  pin TEXT NOT NULL CHECK (LENGTH(pin) = 6 AND pin ~ '^[0-9]{6}$'),
  role TEXT DEFAULT 'cook' CHECK (role IN ('cook', 'chef', 'supervisor')),
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(pin, outlet_id)
);

-- Add prepared_by_staff_id column to order_items
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'order_items' AND column_name = 'prepared_by_staff_id') THEN
    ALTER TABLE order_items ADD COLUMN prepared_by_staff_id UUID REFERENCES kitchen_staff(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_kitchen_staff_outlet ON kitchen_staff(outlet_id);
CREATE INDEX IF NOT EXISTS idx_kitchen_staff_pin ON kitchen_staff(pin);
CREATE INDEX IF NOT EXISTS idx_kitchen_staff_active ON kitchen_staff(is_active);
CREATE INDEX IF NOT EXISTS idx_order_items_prepared_by ON order_items(prepared_by_staff_id);

-- Enable RLS
ALTER TABLE kitchen_staff ENABLE ROW LEVEL SECURITY;

-- RLS Policies for kitchen_staff
DROP POLICY IF EXISTS "kitchen_staff_select_policy" ON kitchen_staff;
CREATE POLICY "kitchen_staff_select_policy" ON kitchen_staff
  FOR SELECT
  USING (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "kitchen_staff_insert_policy" ON kitchen_staff;
CREATE POLICY "kitchen_staff_insert_policy" ON kitchen_staff
  FOR INSERT
  WITH CHECK (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "kitchen_staff_update_policy" ON kitchen_staff;
CREATE POLICY "kitchen_staff_update_policy" ON kitchen_staff
  FOR UPDATE
  USING (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

-- Create kitchen_staff_performance VIEW
CREATE OR REPLACE VIEW kitchen_staff_performance AS
SELECT
  ks.id AS staff_id,
  ks.name AS staff_name,
  ks.role,
  ks.outlet_id,
  COUNT(oi.id) AS items_completed,
  COUNT(DISTINCT oi.order_id) AS orders_completed,
  COALESCE(AVG(EXTRACT(EPOCH FROM (oi.completed_at - oi.created_at))), 0) AS avg_prep_seconds,
  COALESCE(
    ROUND(
      (COUNT(oi.id) FILTER (
        WHERE EXTRACT(EPOCH FROM (oi.completed_at - oi.created_at)) / 60 <= (
          SELECT target_tat_minutes FROM kitchen_stations WHERE name = oi.kitchen_station
        )
      )::NUMERIC / NULLIF(COUNT(oi.id), 0)::NUMERIC) * 100,
      1
    ),
    0
  ) AS on_time_percentage
FROM kitchen_staff ks
LEFT JOIN order_items oi ON ks.id = oi.prepared_by_staff_id AND oi.kds_status = 'ready'
GROUP BY ks.id, ks.name, ks.role, ks.outlet_id;

-- Create kitchen_staff_weekly_summary VIEW
CREATE OR REPLACE VIEW kitchen_staff_weekly_summary AS
SELECT
  ks.id AS staff_id,
  ks.name AS staff_name,
  DATE_TRUNC('week', oi.completed_at) AS week_start,
  COUNT(oi.id) AS items_count,
  COALESCE(
    ROUND(
      (COUNT(oi.id) FILTER (
        WHERE EXTRACT(EPOCH FROM (oi.completed_at - oi.created_at)) / 60 <= (
          SELECT target_tat_minutes FROM kitchen_stations WHERE name = oi.kitchen_station
        )
      )::NUMERIC / NULLIF(COUNT(oi.id), 0)::NUMERIC) * 100,
      1
    ),
    0
  ) AS on_time_percent
FROM kitchen_staff ks
LEFT JOIN order_items oi ON ks.id = oi.prepared_by_staff_id AND oi.kds_status = 'ready'
WHERE oi.completed_at IS NOT NULL
GROUP BY ks.id, ks.name, week_start;

-- RPC: Verify kitchen staff PIN
CREATE OR REPLACE FUNCTION verify_kitchen_staff_pin(
  p_pin TEXT,
  p_outlet_id UUID
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_staff RECORD;
  v_result JSONB;
BEGIN
  -- Find staff by PIN and outlet
  SELECT id, name, role
  INTO v_staff
  FROM kitchen_staff
  WHERE pin = p_pin
    AND outlet_id = p_outlet_id
    AND is_active = true;

  IF v_staff.id IS NOT NULL THEN
    v_result := jsonb_build_object(
      'success', true,
      'staffId', v_staff.id,
      'staffName', v_staff.name,
      'role', v_staff.role
    );
  ELSE
    v_result := jsonb_build_object(
      'success', false,
      'message', 'Invalid PIN or staff not found'
    );
  END IF;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- RPC: Get kitchen staff leaderboard
CREATE OR REPLACE FUNCTION get_kitchen_staff_leaderboard(
  p_outlet_id UUID,
  p_period TEXT DEFAULT 'today'
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
  v_start_date TIMESTAMPTZ;
BEGIN
  -- Determine period start date
  CASE p_period
    WHEN 'today' THEN
      v_start_date := CURRENT_DATE;
    WHEN 'week' THEN
      v_start_date := DATE_TRUNC('week', CURRENT_DATE);
    WHEN 'month' THEN
      v_start_date := DATE_TRUNC('month', CURRENT_DATE);
    ELSE
      v_start_date := CURRENT_DATE;
  END CASE;

  -- Build leaderboard
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'rank', rank_num,
      'staffId', staff_id,
      'staffName', staff_name,
      'role', role,
      'itemsCompleted', items_completed,
      'avgPrepSeconds', ROUND(avg_prep_seconds, 0),
      'onTimePercent', on_time_percent
    )
    ORDER BY rank_num
  ), '[]'::jsonb)
  INTO v_result
  FROM (
    SELECT
      RANK() OVER (ORDER BY COUNT(oi.id) DESC, AVG(EXTRACT(EPOCH FROM (oi.completed_at - oi.created_at))) ASC) AS rank_num,
      ks.id AS staff_id,
      ks.name AS staff_name,
      ks.role,
      COUNT(oi.id) AS items_completed,
      COALESCE(AVG(EXTRACT(EPOCH FROM (oi.completed_at - oi.created_at))), 0) AS avg_prep_seconds,
      COALESCE(
        ROUND(
          (COUNT(oi.id) FILTER (
            WHERE EXTRACT(EPOCH FROM (oi.completed_at - oi.created_at)) / 60 <= (
              SELECT target_tat_minutes FROM kitchen_stations WHERE name = oi.kitchen_station
            )
          )::NUMERIC / NULLIF(COUNT(oi.id), 0)::NUMERIC) * 100,
          1
        ),
        0
      ) AS on_time_percent
    FROM kitchen_staff ks
    LEFT JOIN order_items oi ON ks.id = oi.prepared_by_staff_id
      AND oi.kds_status = 'ready'
      AND oi.completed_at >= v_start_date
    WHERE ks.outlet_id = p_outlet_id
      AND ks.is_active = true
    GROUP BY ks.id, ks.name, ks.role
    HAVING COUNT(oi.id) > 0
  ) ranked;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- RPC: Get staff performance details
CREATE OR REPLACE FUNCTION get_staff_performance(
  p_staff_id UUID,
  p_days INTEGER DEFAULT 7
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
BEGIN
  SELECT jsonb_build_object(
    'summary', (
      SELECT jsonb_build_object(
        'itemsCompleted', items_completed,
        'ordersCompleted', orders_completed,
        'avgPrepSeconds', ROUND(avg_prep_seconds, 0),
        'onTimePercentage', on_time_percentage
      )
      FROM kitchen_staff_performance
      WHERE staff_id = p_staff_id
    ),
    'dailyTrend', (
      SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
          'date', day_date,
          'items', item_count,
          'avgSeconds', ROUND(avg_seconds, 0)
        )
        ORDER BY day_date
      ), '[]'::jsonb)
      FROM (
        SELECT
          DATE(oi.completed_at) AS day_date,
          COUNT(oi.id) AS item_count,
          AVG(EXTRACT(EPOCH FROM (oi.completed_at - oi.created_at))) AS avg_seconds
        FROM order_items oi
        WHERE oi.prepared_by_staff_id = p_staff_id
          AND oi.kds_status = 'ready'
          AND oi.completed_at > NOW() - (p_days || ' days')::INTERVAL
        GROUP BY day_date
      ) daily
    )
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Kitchen staff management migration completed successfully';
END $$;

/*
-- ROLLBACK (uncomment to rollback)
-- DROP FUNCTION IF EXISTS get_staff_performance(UUID, INTEGER);
-- DROP FUNCTION IF EXISTS get_kitchen_staff_leaderboard(UUID, TEXT);
-- DROP FUNCTION IF EXISTS verify_kitchen_staff_pin(TEXT, UUID);
-- DROP VIEW IF EXISTS kitchen_staff_weekly_summary;
-- DROP VIEW IF EXISTS kitchen_staff_performance;
-- ALTER TABLE order_items DROP COLUMN IF EXISTS prepared_by_staff_id;
-- DROP TABLE IF EXISTS kitchen_staff CASCADE;
*/
