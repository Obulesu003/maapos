-- Check for duplicate recipes that could cause double deduction
SELECT 
  p.name as product_name,
  s.name as stock_item_name,
  r.quantity as recipe_quantity,
  COUNT(*) as recipe_count
FROM recipes r
JOIN products p ON p.id = r.product_id
JOIN stock_items s ON s.id = r.ingredient_id
GROUP BY p.name, s.name, r.quantity
HAVING COUNT(*) > 1;

-- Also check all cigarette recipes
SELECT 
  p.name as product_name,
  s.name as stock_item_name,
  r.quantity as recipe_quantity,
  p.pieces_per_pack as product_ppp,
  s.pieces_per_pack as stock_ppp
FROM recipes r
JOIN products p ON p.id = r.product_id
JOIN stock_items s ON s.id = r.ingredient_id
WHERE p.category_id IN (SELECT id FROM categories WHERE name ILIKE '%cigar%');
