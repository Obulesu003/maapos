-- 1. Fix the Logging Data Type (Critical for debugging)
ALTER TABLE inventory_transactions 
ALTER COLUMN quantity TYPE NUMERIC(10, 4);

-- 2. Check Stock Details for Marlboro Red
SELECT 
    id, 
    name, 
    unit, 
    pieces_per_pack, 
    current_stock, 
    price_per_piece, 
    sell_price
FROM stock_items 
WHERE name ILIKE '%Marlboro Red%';

-- 3. Check if there are any other hidden recipes
SELECT * FROM recipes WHERE product_id IN (
    SELECT id FROM products WHERE name ILIKE '%Marlboro Red%'
);
