-- Check Outlet ID Mismatch
SELECT id, name, outlet_id, category_id, is_available 
FROM products 
WHERE name ILIKE '%Marlboro%';

-- Check if there are multiple outlets
SELECT id, name FROM outlets;
