
-- KDS Backend Verification Script
-- Run this in your Supabase SQL Editor to verify schema compatibility

DO $$
DECLARE
    missing_tables text := '';
    missing_columns text := '';
    missing_functions text := '';
BEGIN
    -- 1. Verify Tables
    IF NOT EXISTS (SELECT FROM pg_tables WHERE tablename  = 'kitchen_stations') THEN
        missing_tables := missing_tables || 'kitchen_stations, ';
    END IF;
    IF NOT EXISTS (SELECT FROM pg_tables WHERE tablename  = 'product_stations') THEN
        missing_tables := missing_tables || 'product_stations, ';
    END IF;
    IF NOT EXISTS (SELECT FROM pg_tables WHERE tablename  = 'orders') THEN
        missing_tables := missing_tables || 'orders, ';
    END IF;
    IF NOT EXISTS (SELECT FROM pg_tables WHERE tablename  = 'order_items') THEN
        missing_tables := missing_tables || 'order_items, ';
    END IF;

    -- 2. Verify Columns
    -- Check order_items.kds_status
    IF EXISTS (SELECT FROM pg_tables WHERE tablename = 'order_items') AND 
       NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'order_items' AND column_name = 'kds_status') THEN
        missing_columns := missing_columns || 'order_items.kds_status, ';
    END IF;

    -- Check order_items.kitchen_station
    IF EXISTS (SELECT FROM pg_tables WHERE tablename = 'order_items') AND 
       NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'order_items' AND column_name = 'kitchen_station') THEN
        missing_columns := missing_columns || 'order_items.kitchen_station, ';
    END IF;

    -- 3. Verify Functions (RPC)
    IF NOT EXISTS (SELECT FROM pg_proc WHERE proname = 'bump_kds_item') THEN
        missing_functions := missing_functions || 'bump_kds_item, ';
    END IF;
    
    IF NOT EXISTS (SELECT FROM pg_proc WHERE proname = 'get_kds_stats') THEN
        -- Not critical but good for analytics
        RAISE NOTICE 'Analytics function get_kds_stats is missing (Optional)';
    END IF;

    -- Report Results
    IF length(missing_tables) > 0 OR length(missing_columns) > 0 OR length(missing_functions) > 0 THEN
        RAISE EXCEPTION '
        ❌ KDS BACKEND VERIFICATION FAILED
        Missing Tables: %
        Missing Columns: %
        Missing Functions: %
        
        Please run the migration scripts to set up the necessary schema.', 
        missing_tables, missing_columns, missing_functions;
    ELSE
        RAISE NOTICE '
        ✅ KDS BACKEND VERIFICATION PASSED
        All required tables, columns, and RPC functions are present.';
    END IF;
END $$;
