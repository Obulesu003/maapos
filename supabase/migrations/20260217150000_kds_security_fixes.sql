-- ============================================================================
-- KDS Security Fixes Migration
-- Addresses: brute-force protection, PIN validation, login session creation,
--            recall order guards, limit clamping, analytics date range fix
-- ============================================================================

-- ── 1. Add brute-force protection columns to kitchen_stations ──────────────

ALTER TABLE kitchen_stations
  ADD COLUMN IF NOT EXISTS failed_attempts INT DEFAULT 0;

ALTER TABLE kitchen_stations
  ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ DEFAULT NULL;


-- ── 2. Replace verify_kds_pin with brute-force protection + session insert ─

DROP FUNCTION IF EXISTS public.verify_kds_pin(TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.verify_kds_pin(VARCHAR, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.verify_kds_pin(TEXT);
DROP FUNCTION IF EXISTS public.verify_kds_pin(VARCHAR);

CREATE OR REPLACE FUNCTION verify_kds_pin(
  p_pin TEXT,
  p_ip_address TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS TABLE(
  success BOOLEAN,
  credential_id UUID,
  station_id UUID,
  station_name VARCHAR,
  role VARCHAR,
  session_id UUID
) AS $$
DECLARE
  v_station RECORD;
  v_session_id UUID;
BEGIN
  -- Validate PIN format: must be 4-6 digits
  IF p_pin IS NULL OR p_pin !~ '^\d{4,6}$' THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::UUID, NULL::VARCHAR, NULL::VARCHAR, NULL::UUID;
    RETURN;
  END IF;

  -- Find matching station (skip locked stations)
  SELECT ks.id, ks.name, COALESCE(ks.role, 'station')::VARCHAR AS role_val,
         ks.failed_attempts, ks.locked_until
  INTO v_station
  FROM kitchen_stations ks
  WHERE ks.pin = p_pin
    AND ks.is_active = true
    AND (ks.locked_until IS NULL OR ks.locked_until < now())
  LIMIT 1;

  IF v_station IS NULL THEN
    -- Increment failed_attempts for ALL stations (since we don't know which was targeted)
    -- This is a trade-off: we lock all stations after enough global failures
    -- In practice, with unique PINs this is fine
    UPDATE kitchen_stations
    SET failed_attempts = failed_attempts + 1,
        locked_until = CASE
          WHEN failed_attempts + 1 >= 5 THEN now() + INTERVAL '5 minutes'
          ELSE locked_until
        END
    WHERE is_active = true
      AND pin != p_pin
      AND (locked_until IS NULL OR locked_until < now());

    RETURN QUERY SELECT false, NULL::UUID, NULL::UUID, NULL::VARCHAR, NULL::VARCHAR, NULL::UUID;
    RETURN;
  END IF;

  -- Success: reset failed attempts for this station
  UPDATE kitchen_stations
  SET failed_attempts = 0, locked_until = NULL
  WHERE id = v_station.id;

  -- Create login session
  v_session_id := gen_random_uuid();

  INSERT INTO kds_login_sessions (id, station_id, station_name, role, ip_address, user_agent, is_active)
  VALUES (v_session_id, v_station.id, v_station.name, v_station.role_val, p_ip_address, p_user_agent, true);

  RETURN QUERY SELECT
    true,
    v_station.id,
    v_station.id,
    v_station.name,
    v_station.role_val,
    v_session_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── 3. Replace update_kds_pin with PIN format validation ───────────────────

DROP FUNCTION IF EXISTS public.update_kds_pin(UUID, TEXT, UUID);
DROP FUNCTION IF EXISTS public.update_kds_pin(UUID, VARCHAR, UUID);
DROP FUNCTION IF EXISTS public.update_kds_pin(TEXT, TEXT, UUID);

CREATE OR REPLACE FUNCTION update_kds_pin(
  p_station_id UUID,
  p_new_pin TEXT,
  p_admin_user_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
BEGIN
  -- Validate PIN format
  IF p_new_pin IS NULL OR p_new_pin !~ '^\d{4,6}$' THEN
    RAISE EXCEPTION 'PIN must be 4-6 digits';
  END IF;

  UPDATE kitchen_stations
  SET pin = p_new_pin, updated_at = now()
  WHERE id = p_station_id;

  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── 4. Replace recall_kds_order with status guard ──────────────────────────

DROP FUNCTION IF EXISTS public.recall_kds_order(UUID);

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
  UPDATE order_items SET status = 'preparing', updated_at = now() WHERE order_id = p_order_id;

  RETURN jsonb_build_object('success', true, 'order_id', p_order_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── 5. Replace get_kds_history_v2 with limit clamping ──────────────────────

DROP FUNCTION IF EXISTS public.get_kds_history_v2(INT, UUID, TEXT);
DROP FUNCTION IF EXISTS public.get_kds_history_v2(INT, UUID);
DROP FUNCTION IF EXISTS public.get_kds_history_v2(INT);
DROP FUNCTION IF EXISTS public.get_kds_history_v2();

CREATE OR REPLACE FUNCTION get_kds_history_v2(
  p_limit INT DEFAULT 20,
  p_outlet_id UUID DEFAULT '11111111-1111-1111-1111-111111111111',
  p_station TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_result JSONB;
  v_clamped_limit INT;
BEGIN
  -- Clamp limit to prevent DoS
  v_clamped_limit := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 200);

  SELECT COALESCE(jsonb_agg(order_row), '[]'::jsonb)
  INTO v_result
  FROM (
    SELECT jsonb_build_object(
      'id', o.id,
      'orderNumber', o.order_number,
      'tableNumber', o.table_id,
      'createdAt', o.created_at,
      'status', o.status,
      'priority', CASE WHEN o.is_rush THEN 'rush' ELSE 'normal' END,
      'items', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', oi.id,
          'productName', COALESCE(oi.product_name, 'Unknown'),
          'quantity', COALESCE(oi.quantity, 1),
          'modifiers', COALESCE(oi.modifiers, '[]'::jsonb),
          'notes', COALESCE(oi.notes, ''),
          'station', COALESCE(oi.station, 'general'),
          'status', COALESCE(oi.status, 'ready')
        ))
        FROM order_items oi
        WHERE oi.order_id = o.id
      ), '[]'::jsonb)
    ) AS order_row
    FROM orders o
    WHERE o.outlet_id = p_outlet_id
      AND o.status IN ('completed', 'served', 'archived')
      AND (p_station IS NULL OR EXISTS (
        SELECT 1 FROM order_items oi2
        WHERE oi2.order_id = o.id
          AND LOWER(oi2.station) = LOWER(p_station)
      ))
    ORDER BY o.created_at DESC
    LIMIT v_clamped_limit
  ) sub;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── 6. Replace get_kds_analytics with date range (index-friendly) ──────────

DROP FUNCTION IF EXISTS public.get_kds_analytics(UUID, DATE);

CREATE OR REPLACE FUNCTION get_kds_analytics(
  p_outlet_id UUID DEFAULT '11111111-1111-1111-1111-111111111111',
  p_date DATE DEFAULT CURRENT_DATE
)
RETURNS JSONB AS $$
DECLARE
  v_orders_today INT;
  v_completed_today INT;
  v_avg_tat_seconds NUMERIC;
  v_station_perf JSONB;
  v_date_start TIMESTAMPTZ;
  v_date_end TIMESTAMPTZ;
BEGIN
  v_date_start := p_date::TIMESTAMPTZ;
  v_date_end := (p_date + INTERVAL '1 day')::TIMESTAMPTZ;

  SELECT COUNT(*) INTO v_orders_today
  FROM orders
  WHERE outlet_id = p_outlet_id
    AND created_at >= v_date_start AND created_at < v_date_end;

  SELECT COUNT(*) INTO v_completed_today
  FROM orders
  WHERE outlet_id = p_outlet_id
    AND created_at >= v_date_start AND created_at < v_date_end
    AND status IN ('completed', 'served', 'archived');

  SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (updated_at - created_at))), 0)
  INTO v_avg_tat_seconds
  FROM orders
  WHERE outlet_id = p_outlet_id
    AND created_at >= v_date_start AND created_at < v_date_end
    AND status IN ('completed', 'served', 'archived');

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'station', sub.station,
    'orderCount', sub.order_count,
    'avgTatSeconds', sub.avg_tat
  )), '[]'::jsonb)
  INTO v_station_perf
  FROM (
    SELECT
      oi.station,
      COUNT(DISTINCT oi.order_id) AS order_count,
      COALESCE(AVG(EXTRACT(EPOCH FROM (o.updated_at - o.created_at))), 0) AS avg_tat
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE o.outlet_id = p_outlet_id
      AND o.created_at >= v_date_start AND o.created_at < v_date_end
      AND oi.station != 'none'
    GROUP BY oi.station
    ORDER BY order_count DESC
  ) sub;

  RETURN jsonb_build_object(
    'ordersToday', v_orders_today,
    'completedToday', v_completed_today,
    'avgTatSeconds', ROUND(v_avg_tat_seconds),
    'stationPerformance', v_station_perf
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── 7. Replace get_kds_login_sessions with limit clamping ──────────────────

DROP FUNCTION IF EXISTS public.get_kds_login_sessions(INT);

CREATE OR REPLACE FUNCTION get_kds_login_sessions(p_limit INT DEFAULT 50)
RETURNS JSONB AS $$
DECLARE
  v_clamped_limit INT;
BEGIN
  v_clamped_limit := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);

  RETURN COALESCE((
    SELECT jsonb_agg(row_to_json(s))
    FROM (
      SELECT id, station_id, station_name, role, login_at, logout_at, is_active,
             EXTRACT(EPOCH FROM (COALESCE(logout_at, now()) - login_at)) as duration_seconds
      FROM kds_login_sessions
      ORDER BY login_at DESC
      LIMIT v_clamped_limit
    ) s
  ), '[]'::jsonb);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── 8. Replace add_kitchen_shift with validation ───────────────────────────

DROP FUNCTION IF EXISTS public.add_kitchen_shift(UUID, VARCHAR, TIME, TIME, TEXT[]);

CREATE OR REPLACE FUNCTION add_kitchen_shift(
  p_outlet_id UUID DEFAULT '11111111-1111-1111-1111-111111111111',
  p_name VARCHAR DEFAULT 'New Shift',
  p_start_time TIME DEFAULT '09:00',
  p_end_time TIME DEFAULT '17:00',
  p_days TEXT[] DEFAULT '{mon,tue,wed,thu,fri,sat,sun}'
)
RETURNS JSONB AS $$
DECLARE
  v_id UUID;
BEGIN
  -- Validate name length
  IF LENGTH(TRIM(p_name)) < 1 OR LENGTH(TRIM(p_name)) > 50 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Shift name must be 1-50 characters');
  END IF;

  -- Validate identical times
  IF p_start_time = p_end_time THEN
    RETURN jsonb_build_object('success', false, 'error', 'Start and end time cannot be identical');
  END IF;

  -- Validate at least one day
  IF p_days IS NULL OR array_length(p_days, 1) IS NULL OR array_length(p_days, 1) = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'At least one day must be selected');
  END IF;

  INSERT INTO kitchen_shifts (outlet_id, name, start_time, end_time, days_of_week)
  VALUES (p_outlet_id, TRIM(p_name), p_start_time, p_end_time, p_days)
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('success', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── 9. Replace add_kitchen_station with name validation ────────────────────

DROP FUNCTION IF EXISTS public.add_kitchen_station(UUID, VARCHAR, VARCHAR, INT);

CREATE OR REPLACE FUNCTION add_kitchen_station(
  p_outlet_id UUID,
  p_name VARCHAR,
  p_emoji VARCHAR DEFAULT '',
  p_target_tat INT DEFAULT 10
)
RETURNS JSONB AS $$
DECLARE
  v_max_order INT;
  v_new_id UUID;
BEGIN
  -- Validate name
  IF p_name IS NULL OR LENGTH(TRIM(p_name)) < 1 OR LENGTH(TRIM(p_name)) > 50 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Station name must be 1-50 characters');
  END IF;

  -- Validate target TAT
  IF p_target_tat IS NOT NULL AND (p_target_tat < 1 OR p_target_tat > 120) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Target TAT must be 1-120 minutes');
  END IF;

  SELECT COALESCE(MAX(display_order), 0) INTO v_max_order
  FROM kitchen_stations
  WHERE outlet_id = p_outlet_id;

  INSERT INTO kitchen_stations (outlet_id, name, emoji, display_order, target_tat_minutes)
  VALUES (p_outlet_id, TRIM(p_name), p_emoji, v_max_order + 1, COALESCE(p_target_tat, 10))
  RETURNING id INTO v_new_id;

  RETURN jsonb_build_object(
    'success', true,
    'id', v_new_id,
    'name', TRIM(p_name),
    'display_order', v_max_order + 1
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
