-- Check Current Status of Marlboro Red and others
SELECT 
    id, 
    name, 
    is_available, 
    outlet_id, 
    category_id,
    kitchen_station
FROM products 
WHERE name ILIKE '%Marlboro%' OR name ILIKE '%Gold%' OR category_id IN (SELECT id FROM categories WHERE name ILIKE '%Cigarette%');

-- Check if Category exists
SELECT id, name FROM categories WHERE name ILIKE '%Cigarette%';
