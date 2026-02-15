-- KDS Deep Security Fix v4
-- Fixes: hash exposure, privilege escalation, rate limiting, data leakage, session management

-- ═══════════════════════════════════════
-- 1. RATE LIMITING TABLE
-- ═══════════════════════════════════════
CREATE TABLE IF NOT EXISTS kds_login_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_address TEXT,
  attempted_at TIMESTAMPTZ DEFAULT NOW(),
  success BOOLEAN DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_kds_attempts_ip_time ON kds_login_attempts(ip_address, attempted_at);

ALTER TABLE kds_login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE kds_login_attempts FORCE ROW LEVEL SECURITY;
REVOKE ALL ON kds_login_attempts FROM anon;
GRANT SELECT ON kds_login_attempts TO anon;

-- ═══════════════════════════════════════
-- 2. FIX: Hide pin_hash from anon reads
-- ═══════════════════════════════════════

-- Drop old select policy
DROP POLICY IF EXISTS "anon_select_credentials" ON kitchen_staff_credentials;

-- Revoke direct SELECT so we control via RLS
REVOKE SELECT ON kitchen_staff_credentials FROM anon;

-- Create a secure view that excludes pin_hash
CREATE OR REPLACE VIEW kds_stations_view AS
SELECT
  id,
  station_id,
  station_name,
  role,
  is_active,
  last_login_at,
  login_count,
  created_at,
  updated_at
FROM kitchen_staff_credentials;

-- Grant anon access to the view only
GRANT SELECT ON kds_stations_view TO anon;

-- ═══════════════════════════════════════
-- 3. FIX: Restrict session data for anon
-- ═══════════════════════════════════════

-- Drop old session policies
DROP POLICY IF EXISTS "anon_select_sessions" ON kds_login_sessions;
DROP POLICY IF EXISTS "anon_insert_sessions" ON kds_login_sessions;
DROP POLICY IF EXISTS "anon_update_sessions" ON kds_login_sessions;
DROP POLICY IF EXISTS "anon_delete_sessions" ON kds_login_sessions;

-- Revoke direct access
REVOKE ALL ON kds_login_sessions FROM anon;

-- Create secure view hiding IP and user_agent
CREATE OR REPLACE VIEW kds_sessions_view AS
SELECT
  id,
  station_id,
  logged_in_at,
  logged_out_at,
  session_duration_minutes
FROM kds_login_sessions;

GRANT SELECT ON kds_sessions_view TO anon;

-- ═══════════════════════════════════════
-- 4. FIX: verify_kds_pin with RATE LIMITING
-- ═══════════════════════════════════════
CREATE OR REPLACE FUNCTION verify_kds_pin(
  p_pin TEXT,
  p_ip_address TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS TABLE (
  success BOOLEAN,
  credential_id UUID,
  station_id TEXT,
  station_name TEXT,
  role TEXT,
  session_id UUID
)
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_credential kitchen_staff_credentials;
  v_session_id UUID;
  v_recent_attempts INTEGER;
BEGIN
  -- RATE LIMITING: Check failed attempts in last 5 minutes from this IP
  IF p_ip_address IS NOT NULL THEN
    SELECT COUNT(*) INTO v_recent_attempts
    FROM kds_login_attempts
    WHERE ip_address = p_ip_address
      AND attempted_at > NOW() - INTERVAL '5 minutes'
      AND success = false;

    -- Block after 10 failed attempts in 5 minutes
    IF v_recent_attempts >= 10 THEN
      -- Log the blocked attempt
      INSERT INTO kds_login_attempts (ip_address, success)
      VALUES (p_ip_address, false);

      RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::UUID;
      RETURN;
    END IF;
  END IF;

  -- Find matching credential
  SELECT * INTO v_credential
  FROM kitchen_staff_credentials
  WHERE pin_hash = crypt(p_pin, pin_hash)
    AND is_active = true
  LIMIT 1;

  -- If no match found
  IF v_credential.id IS NULL THEN
    -- Log failed attempt
    INSERT INTO kds_login_attempts (ip_address, success)
    VALUES (p_ip_address, false);

    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::UUID;
    RETURN;
  END IF;

  -- Log successful attempt
  INSERT INTO kds_login_attempts (ip_address, success)
  VALUES (p_ip_address, true);

  -- Create login session
  INSERT INTO kds_login_sessions (credential_id, station_id, ip_address, user_agent)
  VALUES (v_credential.id, v_credential.station_id, p_ip_address, p_user_agent)
  RETURNING id INTO v_session_id;

  -- Invalidate old sessions for this station (max 3 concurrent)
  UPDATE kds_login_sessions
  SET logged_out_at = NOW(),
      session_duration_minutes = EXTRACT(EPOCH FROM (NOW() - logged_in_at)) / 60
  WHERE station_id = v_credential.station_id
    AND logged_out_at IS NULL
    AND id != v_session_id
    AND id NOT IN (
      SELECT id FROM kds_login_sessions
      WHERE station_id = v_credential.station_id
        AND logged_out_at IS NULL
      ORDER BY logged_in_at DESC
      LIMIT 3
    );

  -- Update last login
  UPDATE kitchen_staff_credentials
  SET last_login_at = NOW(),
      login_count = login_count + 1
  WHERE id = v_credential.id;

  RETURN QUERY SELECT
    true,
    v_credential.id,
    v_credential.station_id,
    v_credential.station_name,
    v_credential.role,
    v_session_id;
END;
$$ LANGUAGE plpgsql;

-- ═══════════════════════════════════════
-- 5. FIX: update_kds_pin - require admin session
-- ═══════════════════════════════════════
CREATE OR REPLACE FUNCTION update_kds_pin(
  p_station_id TEXT,
  p_new_pin TEXT,
  p_admin_user_id UUID DEFAULT NULL
)
RETURNS BOOLEAN
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pin_hash TEXT;
  v_admin_session kds_login_sessions;
BEGIN
  -- SECURITY: Only allow if called with a valid admin session
  IF p_admin_user_id IS NOT NULL THEN
    SELECT ls.* INTO v_admin_session
    FROM kds_login_sessions ls
    JOIN kitchen_staff_credentials kc ON ls.credential_id = kc.id
    WHERE ls.id = p_admin_user_id
      AND ls.logged_out_at IS NULL
      AND kc.role = 'admin';

    IF v_admin_session.id IS NULL THEN
      RETURN false; -- Not a valid admin session
    END IF;
  ELSE
    -- No admin session provided - reject
    RETURN false;
  END IF;

  -- Validate PIN length
  IF LENGTH(p_new_pin) != 4 THEN
    RETURN false;
  END IF;

  v_pin_hash := crypt(p_new_pin, gen_salt('bf'));

  UPDATE kitchen_staff_credentials
  SET pin_hash = v_pin_hash,
      updated_at = NOW()
  WHERE station_id = p_station_id;

  RETURN FOUND;
END;
$$ LANGUAGE plpgsql;

-- ═══════════════════════════════════════
-- 6. Session expiry function (auto-expire old sessions)
-- ═══════════════════════════════════════
CREATE OR REPLACE FUNCTION cleanup_expired_kds_sessions()
RETURNS INTEGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  -- Expire sessions older than 12 hours
  UPDATE kds_login_sessions
  SET logged_out_at = NOW(),
      session_duration_minutes = EXTRACT(EPOCH FROM (NOW() - logged_in_at)) / 60
  WHERE logged_out_at IS NULL
    AND logged_in_at < NOW() - INTERVAL '12 hours';

  GET DIAGNOSTICS v_count = ROW_COUNT;

  -- Clean old rate limit records (older than 1 hour)
  DELETE FROM kds_login_attempts
  WHERE attempted_at < NOW() - INTERVAL '1 hour';

  RETURN v_count;
END;
$$ LANGUAGE plpgsql;

-- ═══════════════════════════════════════
-- 7. Verify final state
-- ═══════════════════════════════════════
SELECT 'Tables' as check_type, count(*) as count FROM kitchen_staff_credentials
UNION ALL
SELECT 'Sessions', count(*) FROM kds_login_sessions
UNION ALL
SELECT 'Attempts', count(*) FROM kds_login_attempts;
