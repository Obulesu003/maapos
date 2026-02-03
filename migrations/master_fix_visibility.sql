-- MASTER FIX: Visibility & Schema
-- Run this to fix EVERYTHING

-- 1. Disable Security (Force Visibility)
ALTER TABLE customers DISABLE ROW LEVEL SECURITY;

-- 2. Add Missing 'tier' column (Safe check)
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='customers' AND column_name='tier') THEN 
        ALTER TABLE customers ADD COLUMN tier VARCHAR(20) DEFAULT 'Bronze'; 
    END IF; 
END $$;

-- 3. Verify RLS is OFF (Should be 'f')
SELECT relname, relrowsecurity 
FROM pg_class 
WHERE relname = 'customers';

-- 4. Verify Data (Should show your customers)
SELECT id, name, phone, outlet_id, tier FROM customers;
