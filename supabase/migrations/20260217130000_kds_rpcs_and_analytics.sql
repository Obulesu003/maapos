-- ============================================================================
-- KDS RPCs & Analytics Migration
-- Adds: recall_kds_order, get_kds_history_v2, get_kds_analytics,
--        add_kitchen_station, delete_kitchen_station, update_kds_pin,
--        verify_kds_pin RPCs.
-- Schema: pin, role, description columns on kitchen_stations.
-- Recreates kds_stations_view with role column.
-- ============================================================================

-- ── 1. Schema changes on kitchen_stations ────────────────────────────────────

ALTER TABLE kitchen_stations
  ADD COLUMN IF NOT EXISTS pin VARCHAR(4) DEFAULT '1234';

ALTER TABLE kitchen_stations
  ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'station';

ALTER TABLE kitchen_stations
  ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';

-- Seed default PINs per station
UPDATE kitchen_stations SET pin = '1111' WHERE name = 'Hot'     AND pin = '1234';
UPDATE kitchen_stations SET pin = '2222' WHERE name = 'Fryer'   AND pin = '1234';
UPDATE kitchen_stations SET pin = '3333' WHERE name = 'Salad'   AND pin = '1234';
UPDATE kitchen_stations SET pin = '4444' WHERE name = 'Drinks'  AND pin = '1234';
UPDATE kitchen_stations SET pin = '0000' WHERE name = 'Expo'    AND pin = '1234';

-- Set Expo role to 'expo'
UPDATE kitchen_stations SET role = 'expo' WHERE name = 'Expo' AND role = 'station';


-- ── 2. Recreate kds_stations_view with role column ───────────────────────────

DROP VIEW IF EXISTS kds_stations_view;
CREATE OR REPLACE VIEW kds_stations_view AS
SELECT
  ks.id,
  ks.id AS station_id,
  ks.name AS station_name,
  COALESCE(ks.emoji, '') AS emoji,
  COALESCE(ks.role, 'station') AS role,
  ks.is_active,
  NULL::TIMESTAMPTZ AS last_login_at,
  0 AS login_count
FROM kitchen_stations ks
WHERE ks.is_active = true;


-- ── 3. recall_kds_order RPC ──────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.recall_kds_order(UUID);
DROP FUNCTION IF EXISTS public.recall_kds_order(UUID, TEXT);

CREATE OR REPLACE FUNCTION recall_kds_order(p_order_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_order_exists BOOLEAN;
BEGIN
  SELECT EXISTS(SELECT 1 FROM orders WHERE id = p_order_id) INTO v_order_exists;
  IF NOT v_order_exists THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;
  UPDATE orders SET status = 'preparing' WHERE id = p_order_id;
  UPDATE order_items SET status = 'preparing' WHERE order_id = p_order_id;
  RETURN jsonb_build_object('success', true, 'order_id', p_order_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── 4. get_kds_history_v2 RPC ────────────────────────────────────────────────
-- Note: orders table uses table_id (not table_number), is_rush (not priority)

DROP FUNCTION IF EXISTS public.get_kds_history_v2(INT, UUID);
DROP FUNCTION IF EXISTS public.get_kds_history_v2(INT);
DROP FUNCTION IF EXISTS public.get_kds_history_v2();

CREATE OR REPLACE FUNCTION get_kds_history_v2(
  p_limit INT DEFAULT 20,
  p_outlet_id UUID DEFAULT '11111111-1111-1111-1111-111111111111'
)
RETURNS JSONB AS $$
DECLARE
  v_result JSONB;
BEGIN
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
    ORDER BY o.created_at DESC
    LIMIT p_limit
  ) sub;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── 5. get_kds_analytics RPC ─────────────────────────────────────────────────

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
BEGIN
  SELECT COUNT(*) INTO v_orders_today
  FROM orders
  WHERE outlet_id = p_outlet_id
    AND created_at::date = p_date;

  SELECT COUNT(*) INTO v_completed_today
  FROM orders
  WHERE outlet_id = p_outlet_id
    AND created_at::date = p_date
    AND status IN ('completed', 'served', 'archived');

  SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (updated_at - created_at))), 0)
  INTO v_avg_tat_seconds
  FROM orders
  WHERE outlet_id = p_outlet_id
    AND created_at::date = p_date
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
      AND o.created_at::date = p_date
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


-- ── 6. add_kitchen_station RPC ───────────────────────────────────────────────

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
  SELECT COALESCE(MAX(display_order), 0) INTO v_max_order
  FROM kitchen_stations
  WHERE outlet_id = p_outlet_id;

  INSERT INTO kitchen_stations (outlet_id, name, emoji, display_order, target_tat_minutes)
  VALUES (p_outlet_id, p_name, p_emoji, v_max_order + 1, p_target_tat)
  RETURNING id INTO v_new_id;

  RETURN jsonb_build_object(
    'success', true,
    'id', v_new_id,
    'name', p_name,
    'display_order', v_max_order + 1
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── 7. delete_kitchen_station RPC ────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.delete_kitchen_station(UUID);

CREATE OR REPLACE FUNCTION delete_kitchen_station(p_station_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_deleted_count INT;
BEGIN
  DELETE FROM kitchen_stations WHERE id = p_station_id;
  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

  IF v_deleted_count = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Station not found');
  END IF;

  RETURN jsonb_build_object('success', true, 'deleted_id', p_station_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── 8. update_kds_pin RPC ────────────────────────────────────────────────────
-- Use TEXT to avoid overload conflicts with VARCHAR

DROP FUNCTION IF EXISTS public.update_kds_pin(UUID, VARCHAR, UUID);
DROP FUNCTION IF EXISTS public.update_kds_pin(TEXT, TEXT, UUID);
DROP FUNCTION IF EXISTS public.update_kds_pin(UUID, TEXT, UUID);

CREATE OR REPLACE FUNCTION update_kds_pin(
  p_station_id UUID,
  p_new_pin TEXT,
  p_admin_user_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
BEGIN
  UPDATE kitchen_stations
  SET pin = p_new_pin, updated_at = now()
  WHERE id = p_station_id;

  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── 9. verify_kds_pin RPC ────────────────────────────────────────────────────
-- Use TEXT to avoid overload conflicts with VARCHAR

DROP FUNCTION IF EXISTS public.verify_kds_pin(VARCHAR, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.verify_kds_pin(TEXT, TEXT, TEXT);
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
  SELECT ks.id, ks.name, COALESCE(ks.role, 'station')::VARCHAR AS role_val
  INTO v_station
  FROM kitchen_stations ks
  WHERE ks.pin = p_pin
    AND ks.is_active = true
  LIMIT 1;

  IF v_station IS NULL THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::UUID, NULL::VARCHAR, NULL::VARCHAR, NULL::UUID;
    RETURN;
  END IF;

  v_session_id := gen_random_uuid();

  RETURN QUERY SELECT
    true,
    v_station.id,
    v_station.id,
    v_station.name,
    v_station.role_val,
    v_session_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
