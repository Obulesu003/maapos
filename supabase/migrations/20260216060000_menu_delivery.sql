-- Menu scheduling, combos, allergens, and delivery aggregator tables

-- Menu schedules (time-based product availability)
CREATE TABLE IF NOT EXISTS menu_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  product_id UUID NOT NULL,
  day_of_week INTEGER CHECK (day_of_week BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE menu_schedules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Outlet isolation" ON menu_schedules;
CREATE POLICY "Outlet isolation" ON menu_schedules
  FOR ALL USING (outlet_id = current_setting('app.outlet_id')::uuid);
CREATE INDEX IF NOT EXISTS idx_menu_schedules_product ON menu_schedules(outlet_id, product_id);
CREATE INDEX IF NOT EXISTS idx_menu_schedules_day ON menu_schedules(outlet_id, day_of_week);

-- Combo / meal deals
CREATE TABLE IF NOT EXISTS combos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  combo_price DECIMAL(10,2) NOT NULL,
  is_active BOOLEAN DEFAULT true,
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE combos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Outlet isolation" ON combos;
CREATE POLICY "Outlet isolation" ON combos
  FOR ALL USING (outlet_id = current_setting('app.outlet_id')::uuid);

CREATE TABLE IF NOT EXISTS combo_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  combo_id UUID NOT NULL REFERENCES combos(id) ON DELETE CASCADE,
  product_id UUID NOT NULL,
  quantity INTEGER DEFAULT 1
);

-- Product allergen information
CREATE TABLE IF NOT EXISTS product_allergens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL,
  allergen VARCHAR(50) NOT NULL CHECK (allergen IN (
    'gluten', 'dairy', 'nuts', 'eggs', 'soy', 'shellfish',
    'fish', 'sesame', 'mustard', 'celery', 'lupin', 'molluscs'
  )),
  severity VARCHAR(10) DEFAULT 'contains' CHECK (severity IN ('contains', 'may_contain', 'free_from'))
);

CREATE INDEX IF NOT EXISTS idx_product_allergens ON product_allergens(product_id);

-- Delivery aggregator orders (Swiggy, Zomato, etc.)
CREATE TABLE IF NOT EXISTS aggregator_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  platform VARCHAR(20) NOT NULL CHECK (platform IN ('swiggy', 'zomato', 'direct')),
  external_order_id VARCHAR(100),
  status VARCHAR(20) DEFAULT 'received' CHECK (status IN (
    'received', 'accepted', 'preparing', 'ready', 'picked_up', 'delivered', 'cancelled'
  )),
  order_data JSONB NOT NULL,
  total_amount DECIMAL(10,2),
  commission_percent DECIMAL(5,2),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE aggregator_orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Outlet isolation" ON aggregator_orders;
CREATE POLICY "Outlet isolation" ON aggregator_orders
  FOR ALL USING (outlet_id = current_setting('app.outlet_id')::uuid);
CREATE INDEX IF NOT EXISTS idx_aggregator_orders_status ON aggregator_orders(outlet_id, status);
CREATE INDEX IF NOT EXISTS idx_aggregator_orders_platform ON aggregator_orders(outlet_id, platform, created_at DESC);
