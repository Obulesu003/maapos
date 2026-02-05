-- ========================================================
-- FIX: Update pieces_per_pack for Gold Flake Kings
-- This fixes the inventory deduction for loose cigarette sales
-- ========================================================

-- Fix the PRODUCT table
UPDATE products 
SET pieces_per_pack = 20
WHERE id = '15f61528-08b8-4f3b-8410-1814149f9c85';

-- Fix the STOCK ITEM table
UPDATE stock_items 
SET pieces_per_pack = 20
WHERE id = '21d1d1e4-996c-4252-95f0-0893422ce983';

-- Also fix the other cigarette stock items if they have the same issue
UPDATE stock_items 
SET pieces_per_pack = 20
WHERE name ILIKE '%kings%' AND pieces_per_pack = 1;

-- Verify the fix
SELECT 'Products Fixed:' as status;
SELECT id, name, pieces_per_pack FROM products WHERE name ILIKE '%gold flake%';

SELECT 'Stock Items Fixed:' as status;
SELECT id, name, pieces_per_pack FROM stock_items WHERE name ILIKE '%kings%';
