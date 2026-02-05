-- Check ALL categories starting with 'Cig' or 'Tob' to catch typos
SELECT id, name, type FROM categories WHERE name ILIKE 'Cig%' OR name ILIKE 'Tob%';

-- Check count of products in each
SELECT 
    c.name, 
    c.id, 
    COUNT(p.id) as product_count
FROM categories c
LEFT JOIN products p ON p.category_id = c.id
WHERE c.name ILIKE 'Cig%' OR c.name ILIKE 'Tob%'
GROUP BY c.name, c.id;
