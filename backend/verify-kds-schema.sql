-- Verification queries for KDS schema
-- Run this in Supabase SQL Editor to verify everything

-- 1. Check kitchen_stations table exists and has data
SELECT 'Kitchen Stations Check:' as check;
SELECT COUNT(*) as station_count FROM kitchen_stations;
SELECT name, emoji, display_order FROM kitchen_stations ORDER BY display_order;

-- 2. Check order_items has new KDS columns
SELECT 'Order Items Schema Check:' as check;
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'order_items'
  AND column_name IN ('station_id', 'kds_status', 'started_at', 'bumped_at', 'recalled_at')
ORDER BY column_name;

-- 3. Check product_stations junction table
SELECT 'Product Stations Table:' as check;
SELECT EXISTS (
  SELECT FROM information_schema.tables
  WHERE table_name = 'product_stations'
) as table_exists;

-- 4. Check indexes
SELECT 'Indexes Check:' as check;
SELECT indexname
FROM pg_indexes
WHERE tablename = 'order_items'
  AND indexname LIKE '%station%';

-- 5. Sample data check (if you have any orders)
SELECT 'Sample Order Items:' as check;
SELECT id, product_name, kds_status, station_id, started_at, bumped_at
FROM order_items
LIMIT 5;

-- Final status
SELECT '✅ Schema verification complete!' as status;
