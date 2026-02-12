-- ============================================================================
-- Hybrid Routing Support
-- ============================================================================

-- 1. Create product_stations table for overrides
CREATE TABLE IF NOT EXISTS product_stations (
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  station_id UUID REFERENCES kitchen_stations(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (product_id, station_id)
);

-- 2. Enable RLS
ALTER TABLE product_stations ENABLE ROW LEVEL SECURITY;

-- 3. Policies
DROP POLICY IF EXISTS "Public read access" ON product_stations;
CREATE POLICY "Public read access" ON product_stations FOR SELECT USING (true);

DROP POLICY IF EXISTS "Authenticated write access" ON product_stations;
CREATE POLICY "Authenticated write access" ON product_stations FOR ALL USING (auth.role() = 'authenticated');

-- 4. Ensure categories has kitchen_station_id (should be there from previous migration)
ALTER TABLE categories ADD COLUMN IF NOT EXISTS kitchen_station_id UUID REFERENCES kitchen_stations(id);
