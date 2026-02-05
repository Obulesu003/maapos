-- Check details for the specific Product ID from the network log
SELECT 
    p.id, 
    p.name, 
    p.is_available, 
    p.category_id,
    c.name as category_name
FROM products p
LEFT JOIN categories c ON c.id = p.category_id
WHERE p.id = '8ea79138-bb25-4f25-860b-80e26a58de96';
