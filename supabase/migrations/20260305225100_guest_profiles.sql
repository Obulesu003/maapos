-- ============================================================================
-- Guest Profiles Table
-- Stores customer details captured from QR Menu guest checkout.
-- This was previously in /migrations/guest_schema.sql (outside the Supabase
-- migration pipeline) and may not have been applied. This migration ensures
-- it exists in the live database.
-- ============================================================================

-- Guest Profiles
CREATE TABLE IF NOT EXISTS guest_profiles (
  phone TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT,
  total_orders INTEGER DEFAULT 0,
  last_visit TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE guest_profiles ENABLE ROW LEVEL SECURITY;

-- Drop old policies if they exist (idempotent re-run safety)
DROP POLICY IF EXISTS "Public can upsert guests" ON guest_profiles;
DROP POLICY IF EXISTS "Public can update own guest profile" ON guest_profiles;
DROP POLICY IF EXISTS "Staff can view guests" ON guest_profiles;
DROP POLICY IF EXISTS "Public can select guests" ON guest_profiles;

-- Public can INSERT (during checkout) and UPDATE (repeat visits)
CREATE POLICY "Public can upsert guests" ON guest_profiles
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Public can update own guest profile" ON guest_profiles
  FOR UPDATE
  USING (true);

-- Public and staff can SELECT (for auto-fill and CRM)
CREATE POLICY "Public can select guests" ON guest_profiles
  FOR SELECT
  USING (true);


-- Add guest_phone column to orders if it does not already exist.
-- This links guest self-service orders to guest_profiles.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'guest_phone'
  ) THEN
    ALTER TABLE orders ADD COLUMN guest_phone TEXT REFERENCES guest_profiles(phone);
  END IF;
END $$;
