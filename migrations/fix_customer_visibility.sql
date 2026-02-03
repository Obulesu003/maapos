-- COMPLETE FIX FOR CUSTOMER VISIBILITY (Corrected)
-- Run this in Supabase SQL Editor

-- 1. Safety Check: Ensure at least one Outlet exists
-- (Corrected column: is_active instead of status)
INSERT INTO outlets (name, is_active)
SELECT 'Main Branch', true
WHERE NOT EXISTS (SELECT 1 FROM outlets);

-- 2. Link "Lost" Customers to the Main Outlet
UPDATE customers
SET outlet_id = (SELECT id FROM outlets LIMIT 1)
WHERE outlet_id IS NULL;

-- 3. FIX PERMISSIONS (Crucial for Custom Login Apps)
-- We must explicitly allow 'anon' to read/write customers.

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;

-- Drop any conflicting policies
DROP POLICY IF EXISTS "Enable read access for all users" ON customers;
DROP POLICY IF EXISTS "Enable insert for all users" ON customers;
DROP POLICY IF EXISTS "Enable update for all users" ON customers;

-- Create Open Policies for the App
CREATE POLICY "Enable read access for all users" ON customers
    FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Enable insert for all users" ON customers
    FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Enable update for all users" ON customers
    FOR UPDATE TO anon, authenticated USING (true);

-- Verify Result
SELECT count(*) as total_customers, count(outlet_id) as linked_customers FROM customers;
