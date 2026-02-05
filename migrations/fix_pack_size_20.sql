-- FIX: Update ONLY SPECIFIC cigarette pack sizes to 20
-- Only targeting brands confirmed by user to be 20-packs
-- Leaves other brands (which might genuinely be 10-packs) alone

UPDATE stock_items 
SET pieces_per_pack = 20 
WHERE name IN ('Marlboro Red', 'esse black', 'Classic Milds', 'Classic Regular');

UPDATE products 
SET pieces_per_pack = 20 
WHERE name IN ('Marlboro Red', 'esse black', 'Classic Milds', 'Classic Regular');

-- Verify the change
SELECT name, pieces_per_pack FROM stock_items WHERE name IN ('Marlboro Red', 'esse black', 'Classic Regular');
