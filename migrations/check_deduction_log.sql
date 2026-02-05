-- Check Inventory Transactions for Marlboro Red (Fixed Column Name)
SELECT 
    t.created_at, 
    t.quantity,  -- FIXED from quantity_change
    t.type,      -- FIXED from transaction_type
    s.name as stock_item,
    t.order_id
FROM inventory_transactions t
JOIN stock_items s ON s.id = t.stock_item_id
WHERE s.name ILIKE '%Marlboro Red%'
ORDER BY t.created_at DESC
LIMIT 5;

-- Check Recipes for Marlboro Red Product(s)
-- To see if there are duplicate links causing double deduction
SELECT 
    p.name as product_name, 
    p.is_available,
    r.quantity, 
    s.name as ingredient_name
FROM recipes r
JOIN products p ON p.id = r.product_id
JOIN stock_items s ON s.id = r.ingredient_id
WHERE p.name ILIKE '%Marlboro Red%';
