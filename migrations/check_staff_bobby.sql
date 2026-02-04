-- Check bobby's data in staff table
SELECT id, name, phone, pin, role, is_active, outlet_id 
FROM staff 
WHERE name ILIKE '%bobby%' OR phone LIKE '%8555901956%';
