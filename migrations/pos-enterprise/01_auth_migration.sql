-- ============================================
-- POS Enterprise Upgrade: Auth Migration
-- Issue #49 - Stream A: Auth & Security Layer
-- ============================================
-- Adds authentication-related columns to staff table
-- and creates a sessions table for server-managed session tracking.
-- ============================================

-- ============================================
-- 1. Extend staff table with auth columns
-- ============================================

-- Supabase Auth user ID for linking staff to auth.users
ALTER TABLE staff
  ADD COLUMN IF NOT EXISTS auth_user_id UUID,
  ADD COLUMN IF NOT EXISTS sso_id VARCHAR(255),
  ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS session_limit INTEGER DEFAULT 3;

-- Add comment for clarity
COMMENT ON COLUMN staff.auth_user_id IS 'Links to Supabase auth.users(id) — nullable for gradual migration';
COMMENT ON COLUMN staff.sso_id IS 'External SSO provider identifier for future SSO integration';
COMMENT ON COLUMN staff.mfa_enabled IS 'Whether multi-factor authentication is enabled for this staff member';
COMMENT ON COLUMN staff.last_active_at IS 'Timestamp of the last API activity by this staff member';
COMMENT ON COLUMN staff.session_limit IS 'Maximum number of concurrent active sessions allowed (default 3)';

-- ============================================
-- 2. Create sessions table
-- ============================================

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL,
  device_info TEXT,
  ip_address VARCHAR(45),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ
);

COMMENT ON TABLE sessions IS 'Server-managed session tracking for staff authentication';
COMMENT ON COLUMN sessions.token_hash IS 'Partial hash of the access token for session identification';
COMMENT ON COLUMN sessions.device_info IS 'User-Agent or device identifier';
COMMENT ON COLUMN sessions.ip_address IS 'Client IP address at session creation';
COMMENT ON COLUMN sessions.is_active IS 'False when session is explicitly revoked or expired';
COMMENT ON COLUMN sessions.revoked_at IS 'Timestamp when session was explicitly revoked';

-- ============================================
-- 3. Indexes
-- ============================================

-- Staff auth lookups
CREATE INDEX IF NOT EXISTS idx_staff_auth_user_id
  ON staff (auth_user_id)
  WHERE auth_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_staff_sso_id
  ON staff (sso_id)
  WHERE sso_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_staff_last_active
  ON staff (last_active_at DESC)
  WHERE last_active_at IS NOT NULL;

-- Session lookups
CREATE INDEX IF NOT EXISTS idx_sessions_staff_id
  ON sessions (staff_id, is_active);

CREATE INDEX IF NOT EXISTS idx_sessions_outlet_id
  ON sessions (outlet_id, is_active);

CREATE INDEX IF NOT EXISTS idx_sessions_token_hash
  ON sessions (token_hash);

CREATE INDEX IF NOT EXISTS idx_sessions_expires_at
  ON sessions (expires_at)
  WHERE is_active = true;

-- ============================================
-- 4. RLS Policies for sessions table
-- ============================================

ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

-- Staff can only see their own sessions
CREATE POLICY sessions_select_own ON sessions
  FOR SELECT
  USING (
    staff_id::text = (
      COALESCE(
        current_setting('request.jwt.claims', true)::json->>'staff_id',
        ''
      )
    )
  );

-- Only service role can insert/update/delete sessions
-- (Edge Functions use service_role key, so no additional policy needed
--  for insert/update/delete — they bypass RLS by default)

-- ============================================
-- 5. Cleanup function for expired sessions
-- ============================================

CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  cleaned INTEGER;
BEGIN
  UPDATE sessions
  SET is_active = false,
      revoked_at = CURRENT_TIMESTAMP
  WHERE is_active = true
    AND expires_at < CURRENT_TIMESTAMP;

  GET DIAGNOSTICS cleaned = ROW_COUNT;
  RETURN cleaned;
END;
$$;

COMMENT ON FUNCTION cleanup_expired_sessions IS 'Marks expired sessions as inactive. Call periodically via pg_cron or Edge Function.';
