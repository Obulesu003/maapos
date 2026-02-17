-- ============================================================================
-- Fix: kds_login_sessions missing columns
-- The table was created before station_name/role columns were added to the
-- CREATE TABLE statement. verify_kds_pin INSERT fails without them.
-- Also resets any brute-force lockouts.
-- ============================================================================

-- Add missing columns if they don't exist
ALTER TABLE kds_login_sessions
  ADD COLUMN IF NOT EXISTS station_name VARCHAR(100);

ALTER TABLE kds_login_sessions
  ADD COLUMN IF NOT EXISTS role VARCHAR(20);

ALTER TABLE kds_login_sessions
  ADD COLUMN IF NOT EXISTS ip_address TEXT;

ALTER TABLE kds_login_sessions
  ADD COLUMN IF NOT EXISTS user_agent TEXT;

ALTER TABLE kds_login_sessions
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

-- Reset any brute-force lockouts so stations are accessible
UPDATE kitchen_stations
SET failed_attempts = 0, locked_until = NULL
WHERE failed_attempts > 0 OR locked_until IS NOT NULL;
