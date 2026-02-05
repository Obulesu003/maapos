-- 1. Check for Duplicate Recipes in Cigarettes
-- If a product has > 1 recipe row, it will deduct TWICE.
SELECT 
    p.name as product_name, 
    COUNT(r.id) as recipe_count 
FROM products p
JOIN recipes r ON r.product_id = p.id
JOIN categories c ON c.id = p.category_id
WHERE c.name = 'Cigarettes'
GROUP BY p.name
HAVING COUNT(r.id) > 1;

-- 2. Check Last 10 Transactions for ANY Cigarette
SELECT 
    t.created_at, 
    s.name as stock_item, 
    t.quantity as deduction,
    t.notes 
FROM inventory_transactions t
JOIN stock_items s ON s.id = t.stock_item_id
JOIN categories c ON c.id = s.category_id
WHERE c.name = 'Cigarettes'
ORDER BY t.created_at DESC
LIMIT 10;
