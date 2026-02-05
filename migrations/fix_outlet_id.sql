-- Force ALL products to belong to Main Branch
-- Only safe because you have exactly 1 outlet
UPDATE products 
SET outlet_id = '11111111-1111-1111-1111-111111111111'
WHERE outlet_id IS NULL;

-- Verify
SELECT id, name, outlet_id FROM products WHERE name ILIKE '%Marlboro Gold%';
