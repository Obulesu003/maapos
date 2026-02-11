-- ============================================
-- Seed Kitchen Stations for Supabase
-- Run this AFTER migration
-- ============================================

-- Insert default kitchen stations
-- Using the same outlet ID from seedUsers.ts
INSERT INTO "kitchen_stations" (
  "id",
  "outlet_id",
  "name",
  "emoji",
  "display_order",
  "target_tat_minutes",
  "is_active",
  "created_at",
  "updated_at"
) VALUES
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '11111111-1111-1111-1111-111111111111',
    'Grill',
    '🔥',
    1,
    15,
    true,
    NOW(),
    NOW()
  ),
  (
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    '11111111-1111-1111-1111-111111111111',
    'Fryer',
    '🍟',
    2,
    10,
    true,
    NOW(),
    NOW()
  ),
  (
    'cccccccc-cccc-cccc-cccc-cccccccccccc',
    '11111111-1111-1111-1111-111111111111',
    'Salad',
    '🥗',
    3,
    5,
    true,
    NOW(),
    NOW()
  ),
  (
    'dddddddd-dddd-dddd-dddd-dddddddddddd',
    '11111111-1111-1111-1111-111111111111',
    'Drinks',
    '🍹',
    4,
    3,
    true,
    NOW(),
    NOW()
  ),
  (
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
    '11111111-1111-1111-1111-111111111111',
    'Expo',
    '✅',
    5,
    2,
    true,
    NOW(),
    NOW()
  )
ON CONFLICT ("id") DO NOTHING;

-- Verify stations were created
SELECT "id", "name", "emoji", "display_order", "target_tat_minutes"
FROM "kitchen_stations"
ORDER BY "display_order";
