-- Clear Kitchen Station to verify if that's hiding the product
UPDATE products 
SET 
  is_available = true,
  kitchen_station = NULL
WHERE name ILIKE '%Marlboro Gold%';

-- Verify
SELECT id, name, kitchen_station, is_available FROM products WHERE name ILIKE '%Marlboro Gold%';
