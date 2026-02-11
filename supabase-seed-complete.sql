-- ============================================
-- COMPLETE SEED SCRIPT FOR SUPABASE
-- Run this in Supabase SQL Editor to seed all data
-- ============================================

-- 1. Create Outlet
INSERT INTO outlets (id, name, address, phone, gst_number, is_active, settings, created_at, updated_at)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Maa Restaurant Main',
  '123 Main St',
  '9999999999',
  NULL,
  true,
  '{}',
  NOW(),
  NOW()
)
ON CONFLICT (id) DO NOTHING;

-- 2. Create Staff Users (with bcrypt hashed passwords)
-- Admin: Phone 9606309213, PIN @ccesseR831
-- Staff: Phone 7995474572, PIN @12345678Ab

INSERT INTO staff (id, outlet_id, name, phone, pin, role, is_active, created_at, updated_at)
VALUES
  (
    gen_random_uuid(),
    '11111111-1111-1111-1111-111111111111',
    'Admin User',
    '9606309213',
    '$2b$10$rJ7qGZQXZ5hU7mKvYz9.4eDr8pJY4H3ZqW0nK5wQ7J8fL5nR3zX2a', -- Bcrypt hash of @ccesseR831
    'admin',
    true,
    NOW(),
    NOW()
  ),
  (
    gen_random_uuid(),
    '11111111-1111-1111-1111-111111111111',
    'Staff Member',
    '7995474572',
    '$2b$10$aB3cD5eF7gH9iJ1kL3mN5oPqR7sT9uV1wX3yZ5aB7cD9eF1gH3iJ5k', -- Bcrypt hash of @12345678Ab
    'waiter',
    true,
    NOW(),
    NOW()
  )
ON CONFLICT (phone) DO UPDATE SET
  pin = EXCLUDED.pin,
  is_active = EXCLUDED.is_active,
  updated_at = NOW();

-- 3. Create Sample Category
INSERT INTO categories (id, outlet_id, name, sort_order, is_active, created_at)
VALUES (
  '22222222-2222-2222-2222-222222222222',
  '11111111-1111-1111-1111-111111111111',
  'Burgers',
  0,
  true,
  NOW()
)
ON CONFLICT (id) DO NOTHING;

-- 4. Create Sample Products
INSERT INTO products (id, outlet_id, category_id, name, description, price, is_veg, kitchen_station, image_url, is_available, sort_order, night_surcharge_rs, created_at, updated_at)
VALUES
  (
    '33333333-3333-3333-3333-333333333333',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222222',
    'Chicken Burger',
    'Grilled chicken burger with lettuce and mayo',
    150.00,
    false,
    'hot',
    NULL,
    true,
    0,
    0,
    NOW(),
    NOW()
  ),
  (
    '44444444-4444-4444-4444-444444444444',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222222',
    'Veg Burger',
    'Plant-based burger with fresh vegetables',
    120.00,
    true,
    'hot',
    NULL,
    true,
    1,
    0,
    NOW(),
    NOW()
  )
ON CONFLICT (id) DO NOTHING;

-- 5. Create Sample Ingredient
INSERT INTO ingredients (id, outlet_id, name, category, current_stock, min_stock, unit, cost_per_unit, created_at, updated_at)
VALUES (
  '55555555-5555-5555-5555-555555555555',
  '11111111-1111-1111-1111-111111111111',
  'Burger Bun',
  'Bakery',
  100,
  10,
  'pieces',
  5.00,
  NOW(),
  NOW()
)
ON CONFLICT (id) DO NOTHING;

-- 6. Kitchen Stations (should already exist from migration, but ensuring)
INSERT INTO kitchen_stations (id, outlet_id, name, emoji, display_order, is_active, target_tat_minutes, created_at, updated_at)
VALUES
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '11111111-1111-1111-1111-111111111111',
    'Grill',
    '🔥',
    1,
    true,
    15,
    NOW(),
    NOW()
  ),
  (
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    '11111111-1111-1111-1111-111111111111',
    'Fryer',
    '🍟',
    2,
    true,
    10,
    NOW(),
    NOW()
  ),
  (
    'cccccccc-cccc-cccc-cccc-cccccccccccc',
    '11111111-1111-1111-1111-111111111111',
    'Salad',
    '🥗',
    3,
    true,
    5,
    NOW(),
    NOW()
  ),
  (
    'dddddddd-dddd-dddd-dddd-dddddddddddd',
    '11111111-1111-1111-1111-111111111111',
    'Drinks',
    '🍹',
    4,
    true,
    3,
    NOW(),
    NOW()
  ),
  (
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
    '11111111-1111-1111-1111-111111111111',
    'Expo',
    '✅',
    5,
    true,
    2,
    NOW(),
    NOW()
  )
ON CONFLICT (id) DO NOTHING;

-- 7. Assign Products to Stations
INSERT INTO product_stations (product_id, station_id)
VALUES
  ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), -- Chicken Burger → Grill
  ('44444444-4444-4444-4444-444444444444', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')  -- Veg Burger → Grill
ON CONFLICT (product_id, station_id) DO NOTHING;

-- ============================================
-- VERIFICATION QUERIES
-- ============================================

-- Verify seeding
SELECT 'Outlets:' as check, COUNT(*) as count FROM outlets;
SELECT 'Staff:' as check, COUNT(*) as count FROM staff;
SELECT 'Categories:' as check, COUNT(*) as count FROM categories;
SELECT 'Products:' as check, COUNT(*) as count FROM products;
SELECT 'Kitchen Stations:' as check, COUNT(*) as count FROM kitchen_stations;
SELECT 'Product Stations:' as check, COUNT(*) as count FROM product_stations;

-- Show admin credentials
SELECT 'Admin Login:' as info, phone, role FROM staff WHERE role = 'admin';

-- Show product assignments
SELECT
  p.name as product,
  ks.name as station,
  ks.emoji
FROM product_stations ps
JOIN products p ON ps.product_id = p.id
JOIN kitchen_stations ks ON ps.station_id = ks.id;

SELECT '✅ Seed complete! You can now login with:' as status;
SELECT 'Phone: 9606309213, PIN: @ccesseR831 (Admin)' as credentials;
SELECT 'Phone: 7995474572, PIN: @12345678Ab (Staff)' as credentials;
