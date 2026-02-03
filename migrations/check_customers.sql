-- Check Customers (Corrected)
-- Removed 'tier' column since it doesn't exist yet

SELECT 
    id, 
    name, 
    phone, 
    outlet_id,
    created_at
FROM customers 
ORDER BY created_at DESC;
