-- Force SHOW Marlboro Gold to debug visibility issue
UPDATE products 
SET 
  is_available = true,
  category_id = (SELECT id FROM categories WHERE name ILIKE '%Cigarette%' LIMIT 1)
WHERE name ILIKE '%Marlboro Gold%';

-- Return the product details to verify
SELECT id, name, is_available, category_id FROM products WHERE name ILIKE '%Marlboro Gold%';
