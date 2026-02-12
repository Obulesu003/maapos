-- ============================================================================
-- Complete KDS Setup Migration
-- Runs idempotently (safe to run multiple times)
-- ============================================================================

-- 1. Create Kitchen Stations Table
CREATE TABLE IF NOT EXISTS kitchen_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  emoji TEXT DEFAULT '🍳',
  target_tat_minutes INTEGER DEFAULT 15,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Insert Default Stations (only if they don't exist)
INSERT INTO kitchen_stations (name, emoji, target_tat_minutes)
SELECT 'Grill', '🔥', 20
WHERE NOT EXISTS (SELECT 1 FROM kitchen_stations WHERE name = 'Grill');

INSERT INTO kitchen_stations (name, emoji, target_tat_minutes)
SELECT 'Fryer', '🍟', 12
WHERE NOT EXISTS (SELECT 1 FROM kitchen_stations WHERE name = 'Fryer');

INSERT INTO kitchen_stations (name, emoji, target_tat_minutes)
SELECT 'Salad/Cold', '🥗', 15
WHERE NOT EXISTS (SELECT 1 FROM kitchen_stations WHERE name = 'Salad/Cold');

INSERT INTO kitchen_stations (name, emoji, target_tat_minutes)
SELECT 'Bar', '🍸', 5
WHERE NOT EXISTS (SELECT 1 FROM kitchen_stations WHERE name = 'Bar');

INSERT INTO kitchen_stations (name, emoji, target_tat_minutes)
SELECT 'Expo/Assembly', '📦', 5
WHERE NOT EXISTS (SELECT 1 FROM kitchen_stations WHERE name = 'Expo/Assembly');


-- 3. Add kitchen_station_id to Categories
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'categories' AND column_name = 'kitchen_station_id') THEN
        ALTER TABLE categories ADD COLUMN kitchen_station_id UUID REFERENCES kitchen_stations(id);
    END IF;
END $$;


-- 4. Create Product Stations (Override) Table
CREATE TABLE IF NOT EXISTS product_stations (
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  station_id UUID REFERENCES kitchen_stations(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (product_id, station_id)
);


-- 5. Enable RLS and Policies
ALTER TABLE product_stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE kitchen_stations ENABLE ROW LEVEL SECURITY;

-- Product Stations Policies
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'product_stations' AND policyname = 'Public read access') THEN
        CREATE POLICY "Public read access" ON product_stations FOR SELECT USING (true);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'product_stations' AND policyname = 'Authenticated write access') THEN
        CREATE POLICY "Authenticated write access" ON product_stations FOR ALL USING (auth.role() = 'authenticated');
    END IF;
END $$;

-- Kitchen Stations Policies
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'kitchen_stations' AND policyname = 'Public read access') THEN
        CREATE POLICY "Public read access" ON kitchen_stations FOR SELECT USING (true);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'kitchen_stations' AND policyname = 'Authenticated write access') THEN
        CREATE POLICY "Authenticated write access" ON kitchen_stations FOR ALL USING (auth.role() = 'authenticated');
    END IF;
END $$;


-- 6. Auto-Map Categories to Stations (Best Effort)
-- GRILL
UPDATE categories SET kitchen_station_id = (SELECT id FROM kitchen_stations WHERE name = 'Grill' LIMIT 1)
WHERE LOWER(name) IN ('burgers', 'burger', 'sandwich', 'Sandwiches', 'main course', 'chicken by kilo', 'omlette', 'egg varieties')
AND kitchen_station_id IS NULL;

-- FRYER
UPDATE categories SET kitchen_station_id = (SELECT id FROM kitchen_stations WHERE name = 'Fryer' LIMIT 1)
WHERE LOWER(name) IN ('fries', 'rolls', 'starters', 'crispy chicken', 'nuggets', 'momos')
AND kitchen_station_id IS NULL;

-- SALAD/COLD
UPDATE categories SET kitchen_station_id = (SELECT id FROM kitchen_stations WHERE name = 'Salad/Cold' LIMIT 1)
WHERE LOWER(name) IN ('wraps', 'salads', 'healthy bowls')
AND kitchen_station_id IS NULL;

-- BAR
UPDATE categories SET kitchen_station_id = (SELECT id FROM kitchen_stations WHERE name = 'Bar' LIMIT 1)
WHERE LOWER(name) IN ('hot drinks', 'cold drinks', 'milk shakes', 'mojitos', 'desserts', 'beverages', 'thick shakes')
AND kitchen_station_id IS NULL;

-- EXPO
UPDATE categories SET kitchen_station_id = (SELECT id FROM kitchen_stations WHERE name = 'Expo/Assembly' LIMIT 1)
WHERE LOWER(name) IN ('noodles', 'rice', 'fried rice', 'maggie', 'pizza', 'gravy', 'curries', 'breads')
AND kitchen_station_id IS NULL;


-- 7. Create KDS Staff User (if not exists)
DO $$
DECLARE
  v_outlet_id UUID;
BEGIN
  -- Get first available outlet
  SELECT id INTO v_outlet_id FROM outlets LIMIT 1;
  
  IF v_outlet_id IS NOT NULL THEN
      INSERT INTO staff (id, name, phone, pin, role, outlet_id, is_active)
      VALUES (
        gen_random_uuid(),
        'KDS Display',
        'kds',
        '1234', -- Default PIN
        'kds',
        v_outlet_id,
        true
      ) 
      ON CONFLICT (phone) DO NOTHING;
  END IF;
END $$;
