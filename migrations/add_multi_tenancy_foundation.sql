-- Multi-Tenancy Foundation Migration
-- Issue #38: Add outlet_id columns and RLS policies

-- STEP 1: Add outlet_id columns
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'orders' AND column_name = 'outlet_id'
    ) THEN
        ALTER TABLE orders ADD COLUMN outlet_id UUID REFERENCES outlets(id);
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'kitchen_stations' AND column_name = 'outlet_id'
    ) THEN
        ALTER TABLE kitchen_stations ADD COLUMN outlet_id UUID REFERENCES outlets(id);
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'order_items' AND column_name = 'outlet_id'
    ) THEN
        ALTER TABLE order_items ADD COLUMN outlet_id UUID REFERENCES outlets(id);
    END IF;
END $$;

-- STEP 2: Add performance indexes
CREATE INDEX IF NOT EXISTS idx_orders_outlet_id ON orders(outlet_id);
CREATE INDEX IF NOT EXISTS idx_kitchen_stations_outlet_id ON kitchen_stations(outlet_id);
CREATE INDEX IF NOT EXISTS idx_order_items_outlet_id ON order_items(outlet_id);
CREATE INDEX IF NOT EXISTS idx_orders_outlet_status ON orders(outlet_id, status);
CREATE INDEX IF NOT EXISTS idx_order_items_outlet_order ON order_items(outlet_id, order_id);

-- STEP 3: Enable RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE kitchen_stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

-- STEP 4: Create RLS Policies
DROP POLICY IF EXISTS outlet_isolation_orders ON orders;
DROP POLICY IF EXISTS outlet_isolation_kitchen_stations ON kitchen_stations;
DROP POLICY IF EXISTS outlet_isolation_order_items ON order_items;

CREATE POLICY outlet_isolation_orders ON orders
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY outlet_isolation_kitchen_stations ON kitchen_stations
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY outlet_isolation_order_items ON order_items
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY outlet_access_orders_anon ON orders
    FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY outlet_access_kitchen_stations_anon ON kitchen_stations
    FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY outlet_access_order_items_anon ON order_items
    FOR ALL TO anon USING (true) WITH CHECK (true);

-- STEP 5: Data Migration
DO $$
DECLARE
    v_default_outlet_id UUID;
BEGIN
    SELECT id INTO v_default_outlet_id FROM outlets ORDER BY created_at LIMIT 1;
    
    IF v_default_outlet_id IS NOT NULL THEN
        UPDATE orders SET outlet_id = v_default_outlet_id WHERE outlet_id IS NULL;
        UPDATE kitchen_stations SET outlet_id = v_default_outlet_id WHERE outlet_id IS NULL;
        UPDATE order_items SET outlet_id = v_default_outlet_id WHERE outlet_id IS NULL;
    END IF;
END $$;
