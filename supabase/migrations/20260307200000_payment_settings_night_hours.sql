-- Add night_start_hour and night_end_hour to payment_settings
-- Admins configure these in Settings → Integrations instead of env vars
ALTER TABLE payment_settings ADD COLUMN IF NOT EXISTS night_start_hour INTEGER DEFAULT 22;
ALTER TABLE payment_settings ADD COLUMN IF NOT EXISTS night_end_hour INTEGER DEFAULT 6;
