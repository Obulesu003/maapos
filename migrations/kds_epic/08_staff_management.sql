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
