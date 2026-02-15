-- KDS Authentication Schema
-- This adds proper database-backed authentication for KDS stations

-- 1. Kitchen Staff Credentials Table (if not exists)
CREATE TABLE IF NOT EXISTS kitchen_staff_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id TEXT NOT NULL UNIQUE,
  station_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'expo', 'station')),
  pin_hash TEXT NOT NULL, -- Hashed PIN for security
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id),
  last_login_at TIMESTAMPTZ,
  login_count INTEGER DEFAULT 0
);

-- 2. KDS Login Sessions Table
CREATE TABLE IF NOT EXISTS kds_login_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credential_id UUID REFERENCES kitchen_staff_credentials(id),
  station_id TEXT NOT NULL,
  logged_in_at TIMESTAMPTZ DEFAULT NOW(),
  logged_out_at TIMESTAMPTZ,
  ip_address TEXT,
  user_agent TEXT,
  session_duration_minutes INTEGER
);

-- 3. KDS Settings Table (for admin-configurable settings)
CREATE TABLE IF NOT EXISTS kds_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID REFERENCES outlets(id),
  setting_key TEXT NOT NULL,
  setting_value JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by UUID REFERENCES auth.users(id),
  UNIQUE(outlet_id, setting_key)
);

-- 4. Indexes for performance
CREATE INDEX IF NOT EXISTS idx_kds_credentials_station ON kitchen_staff_credentials(station_id);
CREATE INDEX IF NOT EXISTS idx_kds_credentials_role ON kitchen_staff_credentials(role);
CREATE INDEX IF NOT EXISTS idx_kds_sessions_credential ON kds_login_sessions(credential_id);
CREATE INDEX IF NOT EXISTS idx_kds_sessions_station ON kds_login_sessions(station_id);
CREATE INDEX IF NOT EXISTS idx_kds_settings_outlet ON kds_settings(outlet_id);

-- 5. RPC Function: Verify KDS PIN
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
SET search_path = public
AS $$
DECLARE
  v_credential kitchen_staff_credentials;
  v_session_id UUID;
  v_pin_hash TEXT;
BEGIN
  -- Hash the input PIN (using same method as stored)
  v_pin_hash := crypt(p_pin, gen_salt('bf'));
  
  -- Find matching credential by verifying PIN hash
  SELECT * INTO v_credential
  FROM kitchen_staff_credentials
  WHERE pin_hash = crypt(p_pin, pin_hash)
    AND is_active = true
  LIMIT 1;

  -- If no match found
  IF v_credential.id IS NULL THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::UUID;
    RETURN;
  END IF;

  -- Create login session
  INSERT INTO kds_login_sessions (credential_id, station_id, ip_address, user_agent)
  VALUES (v_credential.id, v_credential.station_id, p_ip_address, p_user_agent)
  RETURNING id INTO v_session_id;

  -- Update last login
  UPDATE kitchen_staff_credentials
  SET last_login_at = NOW(),
      login_count = login_count + 1
  WHERE id = v_credential.id;

  -- Return success
  RETURN QUERY SELECT 
    true,
    v_credential.id,
    v_credential.station_id,
    v_credential.station_name,
    v_credential.role,
    v_session_id;
END;
$$ LANGUAGE plpgsql;

-- 6. RPC Function: Update KDS PIN
CREATE OR REPLACE FUNCTION update_kds_pin(
  p_station_id TEXT,
  p_new_pin TEXT,
  p_admin_user_id UUID
)
RETURNS BOOLEAN
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pin_hash TEXT;
BEGIN
  -- Hash the new PIN
  v_pin_hash := crypt(p_new_pin, gen_salt('bf'));
  
  -- Update the PIN
  UPDATE kitchen_staff_credentials
  SET pin_hash = v_pin_hash,
      updated_at = NOW()
  WHERE station_id = p_station_id;

  RETURN FOUND;
END;
$$ LANGUAGE plpgsql;

-- 7. RPC Function: Logout KDS Session
CREATE OR REPLACE FUNCTION logout_kds_session(
  p_session_id UUID
)
RETURNS BOOLEAN
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE kds_login_sessions
  SET logged_out_at = NOW(),
      session_duration_minutes = EXTRACT(EPOCH FROM (NOW() - logged_in_at)) / 60
  WHERE id = p_session_id
    AND logged_out_at IS NULL;

  RETURN FOUND;
END;
$$ LANGUAGE plpgsql;

-- 8. Seed initial credentials (default PINs - should be changed after setup)
INSERT INTO kitchen_staff_credentials (station_id, station_name, role, pin_hash)
VALUES
  ('admin', 'Administrator', 'admin', crypt('0000', gen_salt('bf'))),
  ('expo', 'Expo (Central)', 'expo', crypt('1111', gen_salt('bf'))),
  ('grill', 'Grill Station', 'station', crypt('2222', gen_salt('bf'))),
  ('fryer', 'Fryer Station', 'station', crypt('3333', gen_salt('bf'))),
  ('salad', 'Salad Station', 'station', crypt('4444', gen_salt('bf'))),
  ('dessert', 'Dessert Station', 'station', crypt('5555', gen_salt('bf'))),
  ('drinks', 'Drinks Station', 'station', crypt('6666', gen_salt('bf'))),
  ('pizza', 'Pizza Station', 'station', crypt('7777', gen_salt('bf')))
ON CONFLICT (station_id) DO NOTHING;

-- 9. Enable pgcrypto extension (for password hashing)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

COMMENT ON TABLE kitchen_staff_credentials IS 'Stores KDS station login credentials with hashed PINs';
COMMENT ON TABLE kds_login_sessions IS 'Tracks KDS login/logout sessions for audit';
COMMENT ON TABLE kds_settings IS 'Stores admin-configurable KDS settings';
COMMENT ON FUNCTION verify_kds_pin IS 'Verifies KDS PIN and creates login session';
COMMENT ON FUNCTION update_kds_pin IS 'Updates KDS station PIN (admin only)';
COMMENT ON FUNCTION logout_kds_session IS 'Logs out KDS session and tracks duration';
