-- ============================================================
-- KDS EPIC - MINIMAL MIGRATION (Safe for Existing Data)
-- ============================================================
--
-- This only ADDS new features without modifying existing data
-- Safe to run on production database with existing orders
--
-- ============================================================

-- ============================================================
-- 1. NEW TABLES ONLY
-- ============================================================

-- Order Events (for recall system)
CREATE TABLE IF NOT EXISTS order_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  reason TEXT,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_events_order_id ON order_events(order_id);
CREATE INDEX IF NOT EXISTS idx_order_events_created_at ON order_events(created_at DESC);

-- Order Comments (for team communication)
CREATE TABLE IF NOT EXISTS order_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  comment_text TEXT NOT NULL,
  mentions TEXT[],
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_comments_order_id ON order_comments(order_id);

-- Alert System
CREATE TABLE IF NOT EXISTS alert_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type TEXT NOT NULL,
  threshold_value NUMERIC NOT NULL,
  is_enabled BOOLEAN DEFAULT true,
  outlet_id UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS alert_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type TEXT NOT NULL,
  triggered_value NUMERIC NOT NULL,
  message TEXT,
  outlet_id UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_alert_events_created_at ON alert_events(created_at DESC);

-- Prep Time History
CREATE TABLE IF NOT EXISTS prep_time_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID,
  station_id UUID,
  prep_seconds INTEGER NOT NULL,
  quantity INTEGER DEFAULT 1,
  outlet_id UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_prep_history_product ON prep_time_history(product_id);
CREATE INDEX IF NOT EXISTS idx_prep_history_station ON prep_time_history(station_id);

-- Kitchen Staff
CREATE TABLE IF NOT EXISTS kitchen_staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  pin TEXT NOT NULL,
  role TEXT DEFAULT 'cook',
  outlet_id UUID,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(pin, outlet_id)
);

CREATE INDEX IF NOT EXISTS idx_kitchen_staff_outlet ON kitchen_staff(outlet_id);
CREATE INDEX IF NOT EXISTS idx_kitchen_staff_pin ON kitchen_staff(pin);

-- ============================================================
-- 2. NEW COLUMNS (only if they don't exist)
-- ============================================================

-- Add priority columns to orders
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

-- Add TAT to kitchen_stations
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'kitchen_stations' AND column_name = 'target_tat_minutes') THEN
    ALTER TABLE kitchen_stations ADD COLUMN target_tat_minutes INTEGER DEFAULT 15;
  END IF;
END $$;

-- Add staff tracking to order_items
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'order_items' AND column_name = 'prepared_by_staff_id') THEN
    ALTER TABLE order_items ADD COLUMN prepared_by_staff_id UUID REFERENCES kitchen_staff(id);
  END IF;
END $$;

-- ============================================================
-- 3. ESSENTIAL RPC FUNCTIONS
-- ============================================================

-- Get KDS History (for recall)
CREATE OR REPLACE FUNCTION get_kds_history(p_outlet_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSONB;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', o.id,
      'orderNumber', o.order_number,
      'createdAt', o.created_at,
      'completedAt', o.completed_at,
      'status', o.status
    )
    ORDER BY o.completed_at DESC
  ) INTO v_result
  FROM orders o
  WHERE o.status = 'completed'
    AND (p_outlet_id IS NULL OR o.outlet_id = p_outlet_id)
  ORDER BY o.completed_at DESC
  LIMIT 20;

  RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$;

-- Recall Order
CREATE OR REPLACE FUNCTION recall_kds_order(
  p_order_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE orders
  SET status = 'active', completed_at = NULL
  WHERE id = p_order_id;

  UPDATE order_items
  SET kds_status = 'pending', completed_at = NULL
  WHERE order_id = p_order_id;

  INSERT INTO order_events (order_id, event_type, reason)
  VALUES (p_order_id, 'recalled', p_reason);

  RETURN jsonb_build_object('success', true, 'orderId', p_order_id);
END;
$$;

-- Toggle Rush Status
CREATE OR REPLACE FUNCTION toggle_order_rush(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_is_rush BOOLEAN;
BEGIN
  UPDATE orders
  SET is_rush = NOT COALESCE(is_rush, false)
  WHERE id = p_order_id
  RETURNING is_rush INTO v_is_rush;

  RETURN jsonb_build_object('success', true, 'isRush', v_is_rush);
END;
$$;

-- Verify Staff PIN
CREATE OR REPLACE FUNCTION verify_kitchen_staff_pin(
  p_pin TEXT,
  p_outlet_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_staff kitchen_staff;
BEGIN
  SELECT * INTO v_staff
  FROM kitchen_staff
  WHERE pin = p_pin
    AND outlet_id = p_outlet_id
    AND is_active = true
  LIMIT 1;

  IF v_staff.id IS NULL THEN
    RETURN jsonb_build_object('success', false);
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'staffId', v_staff.id,
    'staffName', v_staff.name,
    'role', v_staff.role
  );
END;
$$;

-- Get Prep Time Estimate
CREATE OR REPLACE FUNCTION get_prep_time_estimate(
  p_product_id UUID,
  p_station_id UUID,
  p_quantity INTEGER DEFAULT 1
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_avg_seconds NUMERIC;
  v_sample_count INTEGER;
  v_confidence TEXT;
BEGIN
  SELECT AVG(prep_seconds), COUNT(*)
  INTO v_avg_seconds, v_sample_count
  FROM prep_time_history
  WHERE product_id = p_product_id
    AND (p_station_id IS NULL OR station_id = p_station_id)
    AND created_at > NOW() - INTERVAL '30 days'
  LIMIT 50;

  IF v_sample_count >= 10 THEN
    v_confidence := 'high';
  ELSIF v_sample_count >= 5 THEN
    v_confidence := 'medium';
  ELSIF v_sample_count >= 3 THEN
    v_confidence := 'low';
  ELSE
    v_confidence := 'none';
    v_avg_seconds := 300; -- 5 minutes default
  END IF;

  RETURN jsonb_build_object(
    'estimatedSeconds', ROUND(v_avg_seconds * p_quantity),
    'confidence', v_confidence,
    'sampleCount', v_sample_count
  );
END;
$$;

-- ============================================================
-- 4. SUCCESS MESSAGE
-- ============================================================

DO $$
BEGIN
  RAISE NOTICE '✅ Minimal KDS migration completed successfully!';
  RAISE NOTICE 'Added: 6 tables, 4 columns, 5 RPC functions';
  RAISE NOTICE 'No existing data was modified';
END $$;
