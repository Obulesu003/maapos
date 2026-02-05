-- Check Categories matching 'Cigarette'
SELECT * FROM categories WHERE name ILIKE '%Cigarette%' OR name ILIKE '%Tobacco%';

-- Check count of available products in those categories
SELECT 
    c.name as category_name,
    COUNT(p.id) as product_count,
    SUM(CASE WHEN p.is_available THEN 1 ELSE 0 END) as available_count,
    p.outlet_id
FROM products p
JOIN categories c ON c.id = p.category_id
WHERE c.name ILIKE '%Cigarette%' OR c.name ILIKE '%Tobacco%'
GROUP BY c.name, p.outlet_id;

-- Check a few sample products to see their details
SELECT id, name, is_available, category_id, outlet_id, kitchen_station 
FROM products 
WHERE name ILIKE '%Marlboro%' OR name ILIKE '%Gold%' 
LIMIT 5;
