-- Deep Dive into most recent deductions
SELECT 
    t.created_at, 
    t.quantity, 
    t.notes,
    s.name as stock_item, 
    t.order_id
FROM inventory_transactions t
JOIN stock_items s ON s.id = t.stock_item_id
ORDER BY t.created_at DESC 
LIMIT 10;
