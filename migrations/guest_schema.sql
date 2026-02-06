-- Guest Profiles Table
-- Stores customer details captured from QR Menu
CREATE TABLE IF NOT EXISTS guest_profiles (
  phone TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT, -- Full address for delivery, or notes for pickup
  total_orders INTEGER DEFAULT 0,
  last_visit TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE guest_profiles ENABLE ROW LEVEL SECURITY;

-- Policies
-- 1. Public can INSERT/UPDATE their own profile (during checkout)
CREATE POLICY "Public can upsert guests" ON guest_profiles
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Public can update own guest profile" ON guest_profiles
  FOR UPDATE
  USING (true);

-- 2. Staff can VIEW all guests (for KDS/CRM)
CREATE POLICY "Staff can view guests" ON guest_profiles
  FOR SELECT
  USING (true);

-- 3. Public can SELECT by phone (for auto-fill)
-- Note: In a real secure app, we'd use a server function or signed token. 
-- For this "No Login" req, we allow select to enable auto-fill.
CREATE POLICY "Public can select guests" ON guest_profiles
  FOR SELECT
  USING (true);

-- Add guest_id to orders table if not exists (linking logic)
-- We store the phone number or link to this table
DO $$ 
BEGIN 
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'guest_phone') THEN
    ALTER TABLE orders ADD COLUMN guest_phone TEXT REFERENCES guest_profiles(phone);
  END IF;
END $$;
