-- ============================================================================
-- MENU IMAGE UPDATE (V1 RESTORED) - Category Based Uniformity
-- Run this in Supabase SQL Editor
-- ============================================================================

-- Ensure image_url column exists
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url TEXT;

-- ============================================================================
-- STRATEGY: Update by Category (Uniform look per category)
-- ============================================================================

-- Sandwich
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Sandwich');

-- Burger
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Burger');

-- Wraps
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Wraps');

-- Rolls
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1541598144219-c726c0757989?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Rolls');

-- Noodles
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Noodles');

-- Rice
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1603133872878-684f10842f65?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Rice');

-- Fries
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1630384060421-9c0861bd1122?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Fries');

-- Gravy (Curries)
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Gravy');

-- Chicken by Kilo (Grilled/Kebab)
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Chicken by Kilo');

-- Hot Drinks (Tea/Coffee)
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Hot Drinks');

-- Milk Shakes
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1579954115545-a95591f28bfc?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Milk Shakes');

-- Desserts
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Desserts');

-- Pizza
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Pizza');

-- Starters
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6a5?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Starters');

-- Maggie
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Maggie');

-- Omlette
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1510697277337-b2518e6a18ee?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Omlette');

-- Mojitos
UPDATE products 
SET image_url = 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80'
WHERE category_id IN (SELECT id FROM categories WHERE name = 'Mojitos');

-- ============================================================================
-- STEP 2: Minimal Specific Overrides (Pizza & Coffee only)
-- ============================================================================

-- Drinks Specifics
UPDATE products SET image_url = 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=800&q=80' WHERE name ILIKE '%Shake%' OR name ILIKE '%Milk%';
UPDATE products SET image_url = 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80' WHERE name ILIKE '%Mojito%';
UPDATE products SET image_url = 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80' WHERE name ILIKE '%Coffee%';

SELECT 'IMAGES RESTORED TO V1' AS status;
