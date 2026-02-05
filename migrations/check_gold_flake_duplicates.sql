-- 1. Search for ALL Stock Items with "Gold" or "Flake"
SELECT id, name, current_stock, pieces_per_pack, (current_stock * pieces_per_pack) as total_pieces
FROM stock_items 
WHERE name ILIKE '%Gold%' OR name ILIKE '%Flake%';

-- 2. Search for ALL Products with "Gold" or "Flake" and their Recipes
SELECT 
    p.id as product_id,
    p.name as product_name, 
    p.is_available,
    s.name as linked_stock_item,
    s.current_stock,
    s.pieces_per_pack,
    (s.current_stock * s.pieces_per_pack) as calculated_pieces
FROM products p
LEFT JOIN recipes r ON r.product_id = p.id
LEFT JOIN stock_items s ON s.id = r.ingredient_id
WHERE p.name ILIKE '%Gold%' OR p.name ILIKE '%Flake%';
