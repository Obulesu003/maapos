-- Fix Orphaned Customers
-- This script assigns any customer with a missing outlet_id to the main outlet.

UPDATE customers
SET outlet_id = (SELECT id FROM outlets LIMIT 1)
WHERE outlet_id IS NULL;

-- Optional: Verify the fix
-- SELECT * FROM customers;
