-- ========================================================
-- DIAGNOSTIC: Check Cigarette Product / Stock / Recipe Setup
-- Run this in Supabase SQL Editor to diagnose inventory deduction issues
-- ========================================================

-- 1. Check Products table for Gold Flake Kings
SELECT 
    id,
    name,
    price,
    price_per_piece,
    pieces_per_pack,
    category_id
FROM products 
WHERE name ILIKE '%gold flake%' OR name ILIKE '%kings%';

-- 2. Check Stock Items table for Gold Flake Kings
SELECT 
    id,
    name,
    current_stock,
    pieces_per_pack,
    unit
FROM stock_items 
WHERE name ILIKE '%gold flake%' OR name ILIKE '%kings%';

-- 3. Check if there's a Recipe linking Product to Stock Item
-- This is CRITICAL - without this, no inventory deduction happens!
SELECT 
    r.id as recipe_id,
    p.name as product_name,
    si.name as stock_item_name,
    r.quantity as recipe_quantity,
    si.pieces_per_pack as stock_pieces_per_pack,
    p.pieces_per_pack as product_pieces_per_pack
FROM recipes r
JOIN products p ON r.product_id = p.id
JOIN stock_items si ON r.ingredient_id = si.id
WHERE p.name ILIKE '%gold flake%' OR p.name ILIKE '%kings%';

-- 4. If recipe is missing, this query shows all products WITHOUT recipes (potential issues)
SELECT p.id, p.name 
FROM products p
LEFT JOIN recipes r ON r.product_id = p.id
WHERE r.id IS NULL AND p.is_archived IS NOT TRUE
ORDER BY p.name;
