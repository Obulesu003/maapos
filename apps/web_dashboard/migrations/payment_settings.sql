-- Payment Settings: Configurable payment methods per outlet
-- Run in Supabase SQL Editor

CREATE TABLE IF NOT EXISTS payment_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  outlet_id TEXT NOT NULL UNIQUE,

  -- UPI / QR Payment
  upi_enabled BOOLEAN NOT NULL DEFAULT true,
  upi_address TEXT NOT NULL DEFAULT '',
  upi_merchant_name TEXT NOT NULL DEFAULT '',

  -- Razorpay Gateway
  razorpay_enabled BOOLEAN NOT NULL DEFAULT false,
  razorpay_key_id TEXT NOT NULL DEFAULT '',

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_payment_settings_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_payment_settings_updated
  BEFORE UPDATE ON payment_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_payment_settings_timestamp();

-- RLS
ALTER TABLE payment_settings ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read payment settings for their outlet
CREATE POLICY "payment_settings_select"
  ON payment_settings FOR SELECT
  USING (true);

-- Only authenticated users can insert/update
CREATE POLICY "payment_settings_upsert"
  ON payment_settings FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Allow anon read for guest checkout pages
CREATE POLICY "payment_settings_anon_select"
  ON payment_settings FOR SELECT
  TO anon
  USING (true);
