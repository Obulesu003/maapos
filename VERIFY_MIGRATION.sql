-- ============================================================
-- VERIFY KDS MIGRATION SUCCESS
-- ============================================================
-- Run these queries in Supabase SQL Editor to verify everything worked

-- 1. Check New Tables (should return 6 rows)
SELECT
  table_name,
  (SELECT COUNT(*) FROM information_schema.columns WHERE columns.table_name = tables.table_name) as column_count
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'order_events',
    'order_comments',
    'alert_configs',
    'alert_events',
    'prep_time_history',
    'kitchen_staff'
  )
ORDER BY table_name;

-- 2. Check New Columns (should return 4 rows)
SELECT
  table_name,
  column_name,
  data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    (table_name = 'orders' AND column_name IN ('priority_score', 'is_rush'))
    OR (table_name = 'kitchen_stations' AND column_name = 'target_tat_minutes')
    OR (table_name = 'order_items' AND column_name = 'prepared_by_staff_id')
  )
ORDER BY table_name, column_name;

-- 3. Check RPC Functions (should return 5 rows)
SELECT
  routine_name,
  routine_type,
  data_type as return_type
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name IN (
    'get_kds_history',
    'recall_kds_order',
    'toggle_order_rush',
    'verify_kitchen_staff_pin',
    'get_prep_time_estimate'
  )
ORDER BY routine_name;

-- 4. Test a Function (should return empty array or data)
SELECT get_kds_history(NULL);

-- 5. Check Indexes Created
SELECT
  tablename,
  indexname
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('order_events', 'order_comments', 'prep_time_history', 'kitchen_staff')
ORDER BY tablename, indexname;

-- ============================================================
-- Expected Results:
-- Query 1: 6 tables
-- Query 2: 4 columns
-- Query 3: 5 functions
-- Query 4: JSON array (may be empty)
-- Query 5: Multiple indexes
-- ============================================================
