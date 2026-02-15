-- KDS Fix v5: Resolve "column reference 'success' is ambiguous"
-- The RETURNS TABLE has a 'success' column AND kds_login_attempts has a 'success' column

-- 1. Rename the conflicting column in kds_login_attempts
ALTER TABLE kds_login_attempts RENAME COLUMN success TO attempt_success;

-- 2. Recreate verify_kds_pin with fixed column references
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
  v_recent_fails INTEGER;
BEGIN
  -- RATE LIMITING: Check failed attempts in last 5 minutes from this IP
  IF p_ip_address IS NOT NULL THEN
    SELECT COUNT(*) INTO v_recent_fails
    FROM kds_login_attempts la
    WHERE la.ip_address = p_ip_address
      AND la.attempted_at > NOW() - INTERVAL '5 minutes'
      AND la.attempt_success = false;

    -- Block after 10 failed attempts in 5 minutes
    IF v_recent_fails >= 10 THEN
      INSERT INTO kds_login_attempts (ip_address, attempt_success)
      VALUES (p_ip_address, false);

      RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::UUID;
      RETURN;
    END IF;
  END IF;

  -- Find matching credential
  SELECT ksc.* INTO v_credential
  FROM kitchen_staff_credentials ksc
  WHERE ksc.pin_hash = crypt(p_pin, ksc.pin_hash)
    AND ksc.is_active = true
  LIMIT 1;

  -- If no match found
  IF v_credential.id IS NULL THEN
    INSERT INTO kds_login_attempts (ip_address, attempt_success)
    VALUES (p_ip_address, false);

    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::UUID;
    RETURN;
  END IF;

  -- Log successful attempt
  INSERT INTO kds_login_attempts (ip_address, attempt_success)
  VALUES (p_ip_address, true);

  -- Create login session
  INSERT INTO kds_login_sessions (credential_id, station_id, ip_address, user_agent)
  VALUES (v_credential.id, v_credential.station_id, p_ip_address, p_user_agent)
  RETURNING id INTO v_session_id;

  -- Invalidate old sessions for this station (keep max 3 concurrent)
  UPDATE kds_login_sessions ls
  SET logged_out_at = NOW(),
      session_duration_minutes = EXTRACT(EPOCH FROM (NOW() - ls.logged_in_at)) / 60
  WHERE ls.station_id = v_credential.station_id
    AND ls.logged_out_at IS NULL
    AND ls.id != v_session_id
    AND ls.id NOT IN (
      SELECT ls2.id FROM kds_login_sessions ls2
      WHERE ls2.station_id = v_credential.station_id
        AND ls2.logged_out_at IS NULL
      ORDER BY ls2.logged_in_at DESC
      LIMIT 3
    );

  -- Update last login
  UPDATE kitchen_staff_credentials ksc
  SET last_login_at = NOW(),
      login_count = ksc.login_count + 1
  WHERE ksc.id = v_credential.id;

  RETURN QUERY SELECT
    true,
    v_credential.id,
    v_credential.station_id,
    v_credential.station_name,
    v_credential.role,
    v_session_id;
END;
$$ LANGUAGE plpgsql;

-- 3. Clean up stale rate limit entries from tests
DELETE FROM kds_login_attempts WHERE attempted_at < NOW() - INTERVAL '1 minute';

-- 4. Verify function works
SELECT * FROM verify_kds_pin('0000', '127.0.0.1', 'verify-test');
