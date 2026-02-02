-- ============================================
-- Update Product Images (Comprehensive)
-- ============================================

-- 1. SPECIFIC BRANDS (Real Images)
-- Classic Ice Burst
UPDATE products 
SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/2/23/A_lit_Classic_Ice_Burst_Cigarette_in_an_ashtray_next_to_the_Pack.jpg'
WHERE name ILIKE '%Ice Burst%' OR name ILIKE '%Classic Ice%';

-- Marlboro Advance
UPDATE products 
SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/e6/Cigarette_-_Malboro_Advance.jpg'
WHERE name ILIKE '%Marlboro Advance%' OR name ILIKE '%Advance%' AND name ILIKE '%Cigarette%';

-- Gold Flake Kings
UPDATE products 
SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/b/b3/Back_of_the_box_of_gold_klake_kings.jpg'
WHERE name ILIKE '%Gold Flake%' OR name ILIKE '%Kings%';

-- 2. GENERIC FALLBACKS (By Category/Name)

-- Cigarettes (Generic Pack)
UPDATE products 
SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Blank_cigarette_packet_with_logo_removed_and_cigarettes_sticking_out.JPG/800px-Blank_cigarette_packet_with_logo_removed_and_cigarettes_sticking_out.JPG'
WHERE (category_id IN (SELECT id FROM categories WHERE name ILIKE '%Cigarette%') OR name ILIKE '%Cigarette%' OR name ILIKE '%Tobacco%')
  AND (image_url IS NULL OR image_url ILIKE '%broken%');

-- Coffee (Generic Cup)
UPDATE products 
SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/4/45/A_small_cup_of_coffee.JPG'
WHERE (category_id IN (SELECT id FROM categories WHERE name ILIKE '%Coffee%') OR name ILIKE '%Coffee%' OR name ILIKE '%Espresso%' OR name ILIKE '%Cappuccino%')
  AND (image_url IS NULL OR image_url ILIKE '%broken%');

-- Beverages / Soft Drinks (Generic Glass)
UPDATE products 
SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/Glass_of_Cola.jpg/600px-Glass_of_Cola.jpg'
WHERE (category_id IN (SELECT id FROM categories WHERE name ILIKE '%Beverage%' OR name ILIKE '%Drink%') OR name ILIKE '%Cola%' OR name ILIKE '%Sprite%' OR name ILIKE '%Soda%')
  AND (image_url IS NULL OR image_url ILIKE '%broken%');

-- Snacks / Popcorn (Generic)
UPDATE products 
SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d2/Popcorn.jpg/800px-Popcorn.jpg'
WHERE (category_id IN (SELECT id FROM categories WHERE name ILIKE '%Snack%') OR name ILIKE '%Popcorn%' OR name ILIKE '%Chips%')
  AND (image_url IS NULL OR image_url ILIKE '%broken%');

-- Pan Masala
UPDATE products 
SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d5/Paan_Masala_in_India_06.jpg/800px-Paan_Masala_in_India_06.jpg'
WHERE (category_id IN (SELECT id FROM categories WHERE name ILIKE '%Pan%' OR name ILIKE '%Masala%') OR name ILIKE '%Pan Masala%' OR name ILIKE '%Guthka%')
  AND (image_url IS NULL OR image_url ILIKE '%broken%');

-- Dairy (Generic Milk/Yurt)
 UPDATE products 
SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0e/Milk_glass.jpg/600px-Milk_glass.jpg'
WHERE (category_id IN (SELECT id FROM categories WHERE name ILIKE '%Dairy%') OR name ILIKE '%Milk%' OR name ILIKE '%Curd%')
  AND (image_url IS NULL OR image_url ILIKE '%broken%');

-- 3. FINAL CLEANUP
-- Ensure no broken links remain. Set to NULL if still pointing to local dead files.
-- (This allows the UI's emoji fallback to work if even the generic image failed)
UPDATE products 
SET image_url = NULL 
WHERE (image_url IS NOT NULL AND image_url NOT LIKE 'http%' AND image_url NOT LIKE '/uploads%')
   OR (image_url ILIKE '%broken%');
