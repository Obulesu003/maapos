-- Check if Marlboro Gold exists but is hidden or in wrong category
SELECT 
    p.id, 
    p.name, 
    p.is_available, 
    c.name as category_name
FROM products p
LEFT JOIN categories c ON c.id = p.category_id
WHERE p.name ILIKE '%Marlboro Gold%' OR p.name ILIKE '%Gold%';

-- Also check for any 'Unknown' category products
SELECT count(*) as unclassified_count FROM products WHERE category_id IS NULL;
