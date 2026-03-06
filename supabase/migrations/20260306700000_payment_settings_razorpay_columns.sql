-- Add Razorpay columns to payment_settings table
-- These were missing, causing the admin Settings → Integrations → Razorpay UI to silently fail on save

ALTER TABLE payment_settings
  ADD COLUMN IF NOT EXISTS razorpay_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS razorpay_key_id TEXT NOT NULL DEFAULT '';
