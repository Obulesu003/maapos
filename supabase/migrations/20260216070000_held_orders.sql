-- Held orders (saved for later) and split bill tracking

CREATE TABLE IF NOT EXISTS held_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  table_id UUID,
  staff_id UUID,
  customer_name VARCHAR(100),
  items JSONB NOT NULL,
  order_type VARCHAR(20) DEFAULT 'dine_in',
  notes TEXT,
  held_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '4 hours'),
  status VARCHAR(20) DEFAULT 'held' CHECK (status IN ('held', 'recalled', 'expired', 'cancelled'))
);

ALTER TABLE held_orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Outlet isolation" ON held_orders;
CREATE POLICY "Outlet isolation" ON held_orders
  FOR ALL USING (outlet_id = current_setting('app.outlet_id')::uuid);
CREATE INDEX IF NOT EXISTS idx_held_orders_status ON held_orders(outlet_id, status, held_at DESC);
CREATE INDEX IF NOT EXISTS idx_held_orders_table ON held_orders(outlet_id, table_id);

-- Split bill tracking
CREATE TABLE IF NOT EXISTS split_bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id),
  outlet_id UUID NOT NULL,
  split_type VARCHAR(20) CHECK (split_type IN ('equal', 'by_item', 'custom', 'by_seat')),
  splits JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE split_bills ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Outlet isolation" ON split_bills;
CREATE POLICY "Outlet isolation" ON split_bills
  FOR ALL USING (outlet_id = current_setting('app.outlet_id')::uuid);
CREATE INDEX IF NOT EXISTS idx_split_bills_order ON split_bills(order_id);
