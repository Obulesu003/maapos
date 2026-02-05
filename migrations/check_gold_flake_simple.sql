-- Simply get the numbers for Gold Flake Kings
SELECT 
    name, 
    pieces_per_pack, 
    current_stock as packs_in_db, 
    (current_stock * pieces_per_pack) as total_pieces
FROM stock_items 
WHERE name ILIKE '%Gold Flake Kings%';

-- ANY history?
SELECT 
    created_at, 
    quantity as change, 
    notes 
FROM inventory_transactions 
WHERE stock_item_id = (SELECT id FROM stock_items WHERE name ILIKE '%Gold Flake Kings%' LIMIT 1);
