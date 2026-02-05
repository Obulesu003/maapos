-- COMPREHENSIVE DIAGNOSTIC SCRIPT
-- Run this to audit the entire Inventory-Product System

-- 1. Check CIGARETTE Stock Item configurations
SELECT 
    id, 
    name, 
    pieces_per_pack, 
    current_stock, 
    unit 
FROM stock_items 
WHERE category ILIKE '%cigarette%' OR category ILIKE '%cigerrete%' 
ORDER BY name;

-- 2. Check RECIPE setup for Cigarettes (Most critical for deduction)
SELECT 
    p.name as product_name,
    s.name as ingredient_name,
    r.quantity as recipe_qty,
    p.pieces_per_pack as product_ppp,
    s.pieces_per_pack as stock_ppp
FROM recipes r
JOIN products p ON p.id = r.product_id
JOIN stock_items s ON s.id = r.ingredient_id
WHERE p.category_id IN (SELECT id FROM categories WHERE name ILIKE '%cigarette%' OR name ILIKE '%cigerrete%');

-- 3. Check for DUPLICATE Recipes (which would double deductions)
SELECT 
    product_id, 
    ingredient_id, 
    COUNT(*) as duplicate_count
FROM recipes
GROUP BY product_id, ingredient_id
HAVING COUNT(*) > 1;

-- 4. Check VARIANT configurations
SELECT 
    v.id,
    stock_item_id,
    v.name as variant_name, 
    v.pieces_per_pack as variant_ppp,
    s.name as parent_item,
    s.pieces_per_pack as parent_ppp
FROM stock_variants v
JOIN stock_items s ON s.id = v.stock_item_id
ORDER BY s.name;

-- 5. Check Product-Stock Link orphans (Products that exist but won't deduct stock)
SELECT id, name, is_available 
FROM products 
WHERE category_id IN (SELECT id FROM categories WHERE name ILIKE '%cigarette%' OR name ILIKE '%cigerrete%')
AND id NOT IN (SELECT product_id FROM recipes);
