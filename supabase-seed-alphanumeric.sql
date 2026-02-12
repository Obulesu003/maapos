-- ============================================
-- SEED SCRIPT WITH ALPHANUMERIC USERNAMES
-- Run this in Supabase SQL Editor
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
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  updated_at = NOW();

-- 2. Create Staff Users with ALPHANUMERIC usernames
-- Admin: Username ufc2026, PIN 9519511108
-- Staff: Username staff, PIN 112233

-- SAFELY handle existing staff - Update instead of delete to preserve foreign keys
UPDATE staff
SET
  name = 'Admin User',
  phone = 'ufc2026',
  pin = '$2b$10$yqypzkziXI3ays9GDukoOujm1J4yRERfeiGMhuEKpRfQcSfaKFKIC',
  role = 'admin',
  outlet_id = '11111111-1111-1111-1111-111111111111',
  is_active = true,
  updated_at = NOW()
WHERE phone IN ('ufc2026', '9519511108')
  OR role = 'admin';

-- If no admin exists, insert one
INSERT INTO staff (id, outlet_id, name, phone, pin, role, is_active, created_at, updated_at)
SELECT
  gen_random_uuid(),
  '11111111-1111-1111-1111-111111111111',
  'Admin User',
  'ufc2026',
  '$2b$10$yqypzkziXI3ays9GDukoOujm1J4yRERfeiGMhuEKpRfQcSfaKFKIC',
  'admin',
  true,
  NOW(),
  NOW()
WHERE NOT EXISTS (SELECT 1 FROM staff WHERE phone = 'ufc2026');

-- Update or insert staff member
UPDATE staff
SET
  name = 'Staff Member',
  phone = 'staff',
  pin = '$2b$10$kggAj.pmajxsLGt.H6zWoOWJbBfQxY7Evv5EEjZS66JI5Rpehxks6',
  role = 'waiter',
  outlet_id = '11111111-1111-1111-1111-111111111111',
  is_active = true,
  updated_at = NOW()
WHERE phone IN ('staff', '9876543210')
  AND role != 'admin';

-- If no staff exists, insert one
INSERT INTO staff (id, outlet_id, name, phone, pin, role, is_active, created_at, updated_at)
SELECT
  gen_random_uuid(),
  '11111111-1111-1111-1111-111111111111',
  'Staff Member',
  'staff',
  '$2b$10$kggAj.pmajxsLGt.H6zWoOWJbBfQxY7Evv5EEjZS66JI5Rpehxks6',
  'waiter',
  true,
  NOW(),
  NOW()
WHERE NOT EXISTS (SELECT 1 FROM staff WHERE phone = 'staff');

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
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name;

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
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  price = EXCLUDED.price,
  updated_at = NOW();

-- 5. Kitchen Stations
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
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  updated_at = NOW();

-- 6. Assign Products to Stations
INSERT INTO product_stations (product_id, station_id)
VALUES
  ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), -- Chicken Burger → Grill
  ('44444444-4444-4444-4444-444444444444', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')  -- Veg Burger → Grill
ON CONFLICT (product_id, station_id) DO NOTHING;

-- ============================================
-- VERIFICATION QUERIES
-- ============================================

SELECT '✅ Seed complete!' as status;
SELECT '' as blank;
SELECT '🔐 LOGIN CREDENTIALS (Alphanumeric):' as info;
SELECT '' as blank;
SELECT 'Username: ufc2026' as admin_user, 'PIN: 9519511108' as admin_pin, 'Role: admin' as admin_role;
SELECT 'Username: staff' as staff_user, 'PIN: 112233' as staff_pin, 'Role: waiter' as staff_role;
SELECT '' as blank;
SELECT '📊 DATABASE STATUS:' as info;
SELECT '' as blank;
SELECT COUNT(*) || ' outlets' as count FROM outlets;
SELECT COUNT(*) || ' staff members' as count FROM staff;
SELECT COUNT(*) || ' categories' as count FROM categories;
SELECT COUNT(*) || ' products' as count FROM products;
SELECT COUNT(*) || ' kitchen stations' as count FROM kitchen_stations;
