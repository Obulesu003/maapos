-- Check ALL visible Cigarettes now
SELECT id, name, is_available 
FROM products 
WHERE category_id = (SELECT id FROM categories WHERE name = 'Cigarettes')
AND is_available = true;
