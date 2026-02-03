-- Fix Hidden "Orphaned" Customers (e.g. Bobby)
-- This ensures all customers are linked to your main store.

UPDATE customers
SET outlet_id = (SELECT id FROM outlets LIMIT 1)
WHERE outlet_id IS NULL;

-- Verify the fix
SELECT count(*) as fixed_customers FROM customers WHERE outlet_id = (SELECT id FROM outlets LIMIT 1);
