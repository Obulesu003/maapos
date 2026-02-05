-- Deep Dive into Gold Flake Kings
-- 1. Check Stock Item Details (PPP, Current Stock)
SELECT 
    id, 
    name, 
    pieces_per_pack, 
    current_stock, 
    price_per_piece 
FROM stock_items 
WHERE name ILIKE '%Gold Flake Kings%';

-- 2. Check ANY transactions for this item
SELECT 
    t.created_at, 
    t.quantity, 
    t.type, 
    t.notes 
FROM inventory_transactions t
JOIN stock_items s ON s.id = t.stock_item_id
WHERE s.name ILIKE '%Gold Flake Kings%'
ORDER BY t.created_at DESC;

-- 3. Check Recipes linked to this item
SELECT 
    p.name as product_name, 
    r.quantity 
FROM recipes r
JOIN stock_items s ON s.id = r.ingredient_id
JOIN products p ON p.id = r.product_id
WHERE s.name ILIKE '%Gold Flake Kings%';
