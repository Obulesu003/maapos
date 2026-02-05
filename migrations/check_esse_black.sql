-- Investigation: "Esse Black" Drift
-- Check if Main Stock is lower than (Sum of Variants)

SELECT 
    s.name as product,
    s.current_stock as main_stock_packs,
    s.pieces_per_pack as main_ppp,
    
    -- Variant Details
    v.name as variant_name,
    v.current_stock as variant_stock,
    v.pieces_per_pack as variant_ppp,

    -- Totals
    (SELECT SUM(current_stock) FROM stock_variants WHERE stock_item_id = s.id) as sum_variant_packs
FROM stock_items s
LEFT JOIN stock_variants v ON v.stock_item_id = s.id
WHERE s.name ILIKE '%Esse Black%';
