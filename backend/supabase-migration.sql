-- ============================================
-- KDS Migration for Supabase
-- Run this in Supabase SQL Editor
-- ============================================

-- Step 1: Add KDS columns to order_items table
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "kds_status" varchar(20) DEFAULT 'pending';
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "started_at" timestamp;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "recalled_at" timestamp;

-- Step 2: Create index for efficient station queries
CREATE INDEX IF NOT EXISTS "order_items_station_id_idx" ON "order_items" ("station_id");

-- Step 3: Verify columns were added
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'order_items'
  AND column_name IN ('kds_status', 'started_at', 'recalled_at', 'station_id')
ORDER BY column_name;
