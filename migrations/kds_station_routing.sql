-- ============================================================================
-- KDS Station Routing Fix v2
-- Properly maps categories to their correct kitchen stations
-- Run this in Supabase SQL Editor AFTER running BILLING_FIX.sql
-- ============================================================================

-- Step 1: Add kitchen_station_id to categories (if not already added)
ALTER TABLE categories ADD COLUMN IF NOT EXISTS kitchen_station_id UUID REFERENCES kitchen_stations(id);

-- Step 2: Map categories to correct stations
-- GRILL: Burgers, Sandwich, Burger, Main Course, Chicken by Kilo, Omlette
UPDATE categories SET kitchen_station_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
WHERE LOWER(name) IN ('burgers', 'burger', 'sandwich', 'main course', 'chicken by kilo', 'omlette');

-- FRYER: Fries, Rolls, Starters
UPDATE categories SET kitchen_station_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
WHERE LOWER(name) IN ('fries', 'rolls', 'starters');

-- SALAD: Wraps
UPDATE categories SET kitchen_station_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'
WHERE LOWER(name) IN ('wraps');

-- DRINKS: Hot Drinks, Milk Shakes, Mojitos, Desserts
UPDATE categories SET kitchen_station_id = 'dddddddd-dddd-dddd-dddd-dddddddddddd'
WHERE LOWER(name) IN ('hot drinks', 'milk shakes', 'mojitos', 'desserts');

-- EXPO: Noodles, Rice, Maggie, Pizza, Gravy (ready-to-serve / assembly)
UPDATE categories SET kitchen_station_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'
WHERE LOWER(name) IN ('noodles', 'rice', 'maggie', 'pizza', 'gravy');

-- EXCLUDED from KDS: Cigarettes (non-kitchen items)
UPDATE categories SET kitchen_station_id = NULL
WHERE LOWER(name) IN ('cigarettes');

-- Catch-all: Anything still unmapped goes to Grill
UPDATE categories SET kitchen_station_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
WHERE kitchen_station_id IS NULL;

-- Verify the mapping
SELECT c.name AS category, ks.name AS station
FROM categories c
LEFT JOIN kitchen_stations ks ON ks.id = c.kitchen_station_id
ORDER BY ks.name, c.name;

-- Step 4: Create a KDS staff login (if not exists)
-- Login name: "kds", PIN: "1234", role: "kds"
INSERT INTO staff (id, name, phone, pin, role, outlet_id, is_active)
VALUES (
  gen_random_uuid(),
  'kds',
  'kds',
  '1234',
  'kds',
  '11111111-1111-1111-1111-111111111111',
  true
) ON CONFLICT DO NOTHING;
