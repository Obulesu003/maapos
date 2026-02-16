-- Enhanced tables with floor plan support
ALTER TABLE tables ADD COLUMN IF NOT EXISTS floor_id UUID;
ALTER TABLE tables ADD COLUMN IF NOT EXISTS x_position INTEGER DEFAULT 0;
ALTER TABLE tables ADD COLUMN IF NOT EXISTS y_position INTEGER DEFAULT 0;
ALTER TABLE tables ADD COLUMN IF NOT EXISTS width INTEGER DEFAULT 80;
ALTER TABLE tables ADD COLUMN IF NOT EXISTS height INTEGER DEFAULT 80;
ALTER TABLE tables ADD COLUMN IF NOT EXISTS shape VARCHAR(20) DEFAULT 'square';
ALTER TABLE tables ADD COLUMN IF NOT EXISTS min_covers INTEGER DEFAULT 1;
ALTER TABLE tables ADD COLUMN IF NOT EXISTS max_covers INTEGER DEFAULT 4;

-- Floor plans
CREATE TABLE IF NOT EXISTS floor_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  name VARCHAR(100) NOT NULL,
  is_default BOOLEAN DEFAULT false,
  background_image TEXT,
  width INTEGER DEFAULT 800,
  height INTEGER DEFAULT 600,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE floor_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Outlet isolation" ON floor_plans;
CREATE POLICY "Outlet isolation" ON floor_plans
  FOR ALL USING (outlet_id = current_setting('app.outlet_id')::uuid);

-- Reservations
CREATE TABLE IF NOT EXISTS reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  table_id UUID REFERENCES tables(id),
  customer_name VARCHAR(100) NOT NULL,
  customer_phone VARCHAR(20),
  party_size INTEGER NOT NULL DEFAULT 2,
  reservation_date DATE NOT NULL,
  reservation_time TIME NOT NULL,
  duration_minutes INTEGER DEFAULT 90,
  status VARCHAR(20) DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'seated', 'completed', 'cancelled', 'no_show')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE reservations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Outlet isolation" ON reservations;
CREATE POLICY "Outlet isolation" ON reservations
  FOR ALL USING (outlet_id = current_setting('app.outlet_id')::uuid);
CREATE INDEX IF NOT EXISTS idx_reservations_date ON reservations(outlet_id, reservation_date, reservation_time);
CREATE INDEX IF NOT EXISTS idx_reservations_table ON reservations(table_id, reservation_date);

-- Waitlist
CREATE TABLE IF NOT EXISTS waitlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  customer_name VARCHAR(100) NOT NULL,
  customer_phone VARCHAR(20),
  party_size INTEGER NOT NULL DEFAULT 2,
  estimated_wait INTEGER,
  status VARCHAR(20) DEFAULT 'waiting' CHECK (status IN ('waiting', 'notified', 'seated', 'cancelled')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE waitlist ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Outlet isolation" ON waitlist;
CREATE POLICY "Outlet isolation" ON waitlist
  FOR ALL USING (outlet_id = current_setting('app.outlet_id')::uuid);
CREATE INDEX IF NOT EXISTS idx_waitlist_status ON waitlist(outlet_id, status, created_at);
