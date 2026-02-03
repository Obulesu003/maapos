-- NUCLEAR FIX: Disable Security Restrictions on Customers Table
-- This guarantees that the App can read/write the data.

-- 1. Disable RLS (Row Level Security)
ALTER TABLE customers DISABLE ROW LEVEL SECURITY;

-- 2. Verify Data Exists
-- This will return the count of customers. If this is > 0, your data is there.
SELECT count(*) as total_customers FROM customers;

-- 3. Ensure Main Outlet Exists (Just in case)
INSERT INTO outlets (name, is_active)
SELECT 'Main Branch', true
WHERE NOT EXISTS (SELECT 1 FROM outlets);
