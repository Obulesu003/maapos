-- Migration: Multi-Tenancy Foundation (Issue #38)
-- Description: Add outlet_id columns and RLS policies for multi-outlet support

-- Add outlet_id to orders table if not exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'orders' AND column_name = 'outlet_id') THEN
    ALTER TABLE orders ADD COLUMN outlet_id UUID REFERENCES outlets(id);

    -- Update existing orders to have outlet_id from staff
    UPDATE orders o
    SET outlet_id = s.outlet_id
    FROM staff s
    WHERE o.staff_id = s.id AND o.outlet_id IS NULL;
  END IF;
END $$;

-- Add outlet_id to kitchen_stations if not exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'kitchen_stations' AND column_name = 'outlet_id') THEN
    ALTER TABLE kitchen_stations ADD COLUMN outlet_id UUID REFERENCES outlets(id);
  END IF;
END $$;

-- Create RLS policies for orders (outlet-scoped)
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "orders_select_policy" ON orders;
CREATE POLICY "orders_select_policy" ON orders
  FOR SELECT
  USING (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "orders_insert_policy" ON orders;
CREATE POLICY "orders_insert_policy" ON orders
  FOR INSERT
  WITH CHECK (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "orders_update_policy" ON orders;
CREATE POLICY "orders_update_policy" ON orders
  FOR UPDATE
  USING (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

-- Create RLS policies for order_items
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "order_items_select_policy" ON order_items;
CREATE POLICY "order_items_select_policy" ON order_items
  FOR SELECT
  USING (
    order_id IN (
      SELECT id FROM orders WHERE outlet_id IN (
        SELECT outlet_id FROM staff WHERE id = auth.uid()
      )
    )
  );

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_orders_outlet_id ON orders(outlet_id);
CREATE INDEX IF NOT EXISTS idx_orders_outlet_status ON orders(outlet_id, status);

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Multi-tenancy migration completed successfully';
END $$;

/*
-- ROLLBACK (uncomment to rollback)
-- DROP POLICY IF EXISTS "orders_select_policy" ON orders;
-- DROP POLICY IF EXISTS "orders_insert_policy" ON orders;
-- DROP POLICY IF EXISTS "orders_update_policy" ON orders;
-- DROP POLICY IF EXISTS "order_items_select_policy" ON order_items;
-- DROP INDEX IF EXISTS idx_orders_outlet_id;
-- DROP INDEX IF EXISTS idx_orders_outlet_status;
-- ALTER TABLE orders DROP COLUMN IF EXISTS outlet_id;
-- ALTER TABLE kitchen_stations DROP COLUMN IF EXISTS outlet_id;
*/
