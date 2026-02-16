-- Loyalty tiers, points ledger, and customer feedback

-- Loyalty tiers
CREATE TABLE IF NOT EXISTS loyalty_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  name VARCHAR(50) NOT NULL,
  min_points INTEGER NOT NULL DEFAULT 0,
  discount_percent DECIMAL(5,2) DEFAULT 0,
  benefits JSONB DEFAULT '[]',
  color VARCHAR(7) DEFAULT '#6366f1',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE loyalty_tiers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Outlet isolation" ON loyalty_tiers;
CREATE POLICY "Outlet isolation" ON loyalty_tiers
  FOR ALL USING (outlet_id = current_setting('app.outlet_id')::uuid);
CREATE INDEX IF NOT EXISTS idx_loyalty_tiers_outlet ON loyalty_tiers(outlet_id, min_points);

-- Loyalty points ledger
CREATE TABLE IF NOT EXISTS loyalty_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  customer_id UUID NOT NULL,
  order_id UUID,
  points INTEGER NOT NULL,
  type VARCHAR(20) CHECK (type IN ('earn', 'redeem', 'bonus', 'expire', 'adjust')),
  description TEXT,
  balance_after INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE loyalty_points ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Outlet isolation" ON loyalty_points;
CREATE POLICY "Outlet isolation" ON loyalty_points
  FOR ALL USING (outlet_id = current_setting('app.outlet_id')::uuid);
CREATE INDEX IF NOT EXISTS idx_loyalty_customer ON loyalty_points(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_loyalty_outlet ON loyalty_points(outlet_id, created_at DESC);

-- Customer feedback
CREATE TABLE IF NOT EXISTS customer_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  order_id UUID,
  customer_id UUID,
  rating INTEGER CHECK (rating BETWEEN 1 AND 5),
  food_rating INTEGER CHECK (food_rating BETWEEN 1 AND 5),
  service_rating INTEGER CHECK (service_rating BETWEEN 1 AND 5),
  comment TEXT,
  tags TEXT[],
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE customer_feedback ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Outlet isolation" ON customer_feedback;
CREATE POLICY "Outlet isolation" ON customer_feedback
  FOR ALL USING (outlet_id = current_setting('app.outlet_id')::uuid);
CREATE INDEX IF NOT EXISTS idx_feedback_outlet ON customer_feedback(outlet_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_rating ON customer_feedback(outlet_id, rating);
