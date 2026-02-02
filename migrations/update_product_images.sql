-- ============================================
-- THE DEEP DIVE: ULTRA-GRANULAR PRODUCT IMAGES (V5)
-- ============================================

-- --------------------------------------------
-- 1. ITC CLASSIC FAMILY
-- --------------------------------------------
-- Classic Double Burst (New)
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/e8/Classic_Double_Burst.jpg'
WHERE name ILIKE '%Double Burst%' OR name ILIKE '%Classic Double%';

-- Classic Ice Burst
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/2/23/A_lit_Classic_Ice_Burst_Cigarette_in_an_ashtray_next_to_the_Pack.jpg'
WHERE (name ILIKE '%Ice Burst%' OR name ILIKE '%Classic Ice%') AND name NOT ILIKE '%Double%';

-- Classic Verve
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/ec/Classic_Verve.jpg'
WHERE name ILIKE '%Verve%';

-- Classic Regular / Milds / Ultra Milds (Standard Premium Pack)
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1a/Classic_packs.jpg/800px-Classic_packs.jpg'
WHERE (name ILIKE '%Classic%' OR name ILIKE '%Wills Classic%') 
  AND name NOT ILIKE '%Ice%' AND name NOT ILIKE '%Burst%' AND name NOT ILIKE '%Verve%';


-- --------------------------------------------
-- 2. MARLBORO FAMILY
-- --------------------------------------------
-- Marlboro Edge (New)
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/c/c4/Marlboro_Edge.jpg'
WHERE name ILIKE '%Edge%';

-- Marlboro Advance
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/e6/Cigarette_-_Malboro_Advance.jpg'
WHERE name ILIKE '%Advance%';

-- Marlboro Gold / Lights (Soft or Hard Pack distinctive look)
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f4/Pack_of_Marlboro_Gold_Soft_Pack.jpg/600px-Pack_of_Marlboro_Gold_Soft_Pack.jpg'
WHERE name ILIKE '%Marlboro Gold%' OR name ILIKE '%Marlboro Light%' OR name ILIKE '%Marlboro Fine%';

-- Marlboro Clove / Black / Fuse (Using Black Clove styling)
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/e2/Djarum_black_clove_cigarettes.jpg'
WHERE name ILIKE '%Marlboro Clove%' OR name ILIKE '%Black%' OR name ILIKE '%Fuse%' OR name ILIKE '%Double Mix%';

-- Marlboro Red (Standard)
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Marlboro_pack.JPG/640px-Marlboro_pack.JPG'
WHERE (name ILIKE '%Marlboro%' OR name ILIKE '%Red%') 
  AND name NOT ILIKE '%Advance%' AND name NOT ILIKE '%Gold%' AND name NOT ILIKE '%Light%' 
  AND name NOT ILIKE '%Edge%' AND name NOT ILIKE '%Fuse%' AND name NOT ILIKE '%Black%';


-- --------------------------------------------
-- 3. GOLD FLAKE FAMILY
-- --------------------------------------------
-- Gold Flake Super Star (New)
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/c/c5/Gold_flake_superster_cigarette.jpg'
WHERE name ILIKE '%Super Star%' OR name ILIKE '%Superstar%';

-- Gold Flake Small / Honeydew / Capstan
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/46/Vintage_Gold_Flake_Pack.jpg/800px-Vintage_Gold_Flake_Pack.jpg'
WHERE name ILIKE '%Small%' OR name ILIKE '%Honeydew%' OR name ILIKE '%Capstan%';

-- Gold Flake Kings / Lights (Standard Box)
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/b/b3/Back_of_the_box_of_gold_klake_kings.jpg'
WHERE (name ILIKE '%Gold Flake%' OR name ILIKE '%Kings%') 
  AND name NOT ILIKE '%Small%' AND name NOT ILIKE '%Super%' AND name NOT ILIKE '%Honeydew%';


-- --------------------------------------------
-- 4. DUNHILL FAMILY
-- --------------------------------------------
-- Dunhill Switch (Capsule)
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/3/36/Dunhill_SWITCH.jpg'
WHERE name ILIKE '%Switch%' OR name ILIKE '%Capsule%';

-- Dunhill Blue / Fine Cut
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/0/07/Dunhill_Fine_Cut.JPG'
WHERE name ILIKE '%Dunhill Blue%' OR name ILIKE '%Fine Cut%' OR name ILIKE '%Nanocut%' OR name ILIKE '%Silver%';

-- Dunhill International (Red)
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/9/90/Dunhill.jpg'
WHERE name ILIKE '%Dunhill%' AND name NOT ILIKE '%Switch%' AND name NOT ILIKE '%Blue%' AND name NOT ILIKE '%Fine%';


-- --------------------------------------------
-- 5. CAMEL FAMILY
-- --------------------------------------------
-- Camel Crush / Activate
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/9/92/Camel_Crush_Menthol_cigarette_pack_from_US_duty-free_shop_%282023%29.jpg'
WHERE name ILIKE '%Crush%' OR name ILIKE '%Activate%' OR name ILIKE '%Menthol%';

-- Camel Blue / Lights
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/Camel_blue_cigarettes_%28China%29.jpg/600px-Camel_blue_cigarettes_%28China%29.jpg'
WHERE name ILIKE '%Camel Blue%' OR name ILIKE '%Camel Light%';

-- Camel Regular / Yellow
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/42/Camel_Cigarettes.jpg/800px-Camel_Cigarettes.jpg'
WHERE name ILIKE '%Camel%' AND name NOT ILIKE '%Blue%' AND name NOT ILIKE '%Crush%' AND name NOT ILIKE '%Light%';


-- --------------------------------------------
-- 6. INTERNATIONAL & OTHERS
-- --------------------------------------------
-- State Express 555
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/86/State_Express_555_cigarettes_tin.JPG/800px-State_Express_555_cigarettes_tin.JPG'
WHERE name ILIKE '%555%' OR name ILIKE '%State Express%';

-- Rothmans
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/ea/Rothmans_Cigarettes.jpg'
WHERE name ILIKE '%Rothmans%';

-- Benson & Hedges
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/ea/Benson_and_Hedges_cigarette_tin.JPG'
WHERE name ILIKE '%Benson%' OR name ILIKE '%Hedges%';

-- Navy Cut / Players
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/4/4c/Package_of_20_Players_Navy_Cut_Cigarettes.JPG'
WHERE name ILIKE '%Navy Cut%' OR name ILIKE '%Players%';

-- Capstan (Specific)
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/2/29/Capstan_cigarettes_tin%2C_WD%26HO_Wills.JPG'
WHERE name ILIKE '%Capstan%';

-- Gudang Garam
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/8/87/Gudang_Garam_Signature.png'
WHERE name ILIKE '%Gudang%' OR name ILIKE '%Garam%';

-- Djarum Black
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/e2/Djarum_black_clove_cigarettes.jpg'
WHERE name ILIKE '%Djarum%' OR name ILIKE '%Black%' OR name ILIKE '%Krete%';


-- --------------------------------------------
-- 7. SLIMS / ESSE / MOND
-- --------------------------------------------
UPDATE products SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/86/Cigarettes_in_a_cigarette_packet_%28close-up%29.JPG/800px-Cigarettes_in_a_cigarette_packet_%28close-up%29.JPG'
WHERE name ILIKE '%Esse%' OR name ILIKE '%Mond%' OR name ILIKE '%Slim%';


-- --------------------------------------------
-- 8. GENERIC FALLBACK
-- --------------------------------------------
UPDATE products 
SET image_url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Blank_cigarette_packet_with_logo_removed_and_cigarettes_sticking_out.JPG/800px-Blank_cigarette_packet_with_logo_removed_and_cigarettes_sticking_out.JPG'
WHERE (category_id IN (SELECT id FROM categories WHERE name ILIKE '%Cigarette%') OR name ILIKE '%Cigarette%' OR name ILIKE '%Tobacco%')
  AND (image_url IS NULL OR image_url ILIKE '%broken%' OR image_url = '');
