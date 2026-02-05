-- ONLY Check Transactions (Simpler Output)
SELECT 
    t.created_at, 
    s.name as item,
    t.quantity as pack_deduction, 
    s.pieces_per_pack,
    (t.quantity * s.pieces_per_pack) as calculated_pieces_deducted,
    t.notes 
FROM inventory_transactions t
JOIN stock_items s ON s.id = t.stock_item_id
WHERE s.name ILIKE '%Marlboro Red%'
ORDER BY t.created_at DESC
LIMIT 5;
