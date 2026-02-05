-- Check for Duplicate Categories (Corrected)
SELECT id, name, sort_order
FROM categories 
WHERE name ILIKE '%Cigarette%' OR name ILIKE '%Tobacco%';

-- Check Kitchen Station of Marlboro Gold
SELECT id, name, kitchen_station, is_veg 
FROM products 
WHERE id = '8ea79138-bb25-4f25-860b-80e26a58de96';
