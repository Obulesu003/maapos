-- CHECK VARIANTS (Combined View)
-- This confirms if you have "9 of 10-pack" and "2 of 20-pack"
SELECT 
    s.name as product_name,
    s.current_stock as main_stock_packs,
    v.name as variant_name,
    v.current_stock as variant_stock,
    v.pieces_per_pack as variant_ppp
FROM stock_variants v
JOIN stock_items s ON s.id = v.stock_item_id
WHERE s.name ILIKE '%Gold Flake Kings%';
