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
