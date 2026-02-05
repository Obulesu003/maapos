-- Check Stock Variants for Gold Flake Kings
SELECT 
    v.id, 
    v.name as variant_name, 
    v.pieces_per_pack as variant_ppp, 
    v.sell_price as price,
    s.name as parent_item
FROM stock_variants v
JOIN stock_items s ON s.id = v.stock_item_id
WHERE s.name ILIKE '%Gold Flake Kings%';

-- Double Check Stock Item precise value again
SELECT name, current_stock FROM stock_items WHERE name ILIKE '%Gold Flake Kings%';
