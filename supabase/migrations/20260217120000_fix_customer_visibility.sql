-- ============================================================================
-- Fix Customer & Core Table Visibility
-- Ensures RLS policies allow the app to read/write customers, products,
-- stock_items, categories, and outlets via the anon/authenticated keys.
-- Also fixes the visit_count vs total_visits column name mismatch.
-- ============================================================================

-- ── 1. Customers: Enable RLS with open policies ─────────────────────────

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "customers_select_all" ON customers;
CREATE POLICY "customers_select_all" ON customers
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "customers_insert_all" ON customers;
CREATE POLICY "customers_insert_all" ON customers
  FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "customers_update_all" ON customers;
CREATE POLICY "customers_update_all" ON customers
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "customers_delete_auth" ON customers;
CREATE POLICY "customers_delete_auth" ON customers
  FOR DELETE TO authenticated USING (true);


-- ── 2. Fix column name: add total_visits as alias for visit_count ───────
-- The code reads total_visits but the RPC writes to visit_count.
-- Add total_visits column and keep them in sync, or just rename.

-- Add total_visits if it doesn't exist (copy from visit_count)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'customers' AND column_name = 'total_visits'
  ) THEN
    ALTER TABLE customers ADD COLUMN total_visits INTEGER DEFAULT 0;

    -- Backfill from visit_count if it exists
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'customers' AND column_name = 'visit_count'
    ) THEN
      UPDATE customers SET total_visits = COALESCE(visit_count, 0);
    END IF;
  END IF;
END;
$$;


-- ── 3. Products: Ensure readable ────────────────────────────────────────

DO $$
BEGIN
  ALTER TABLE products ENABLE ROW LEVEL SECURITY;

  DROP POLICY IF EXISTS "products_select_all" ON products;
  CREATE POLICY "products_select_all" ON products
    FOR SELECT TO anon, authenticated USING (true);

  DROP POLICY IF EXISTS "products_insert_auth" ON products;
  CREATE POLICY "products_insert_auth" ON products
    FOR INSERT TO authenticated WITH CHECK (true);

  DROP POLICY IF EXISTS "products_update_auth" ON products;
  CREATE POLICY "products_update_auth" ON products
    FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
END;
$$;


-- ── 4. Categories: Ensure readable ──────────────────────────────────────

DO $$
BEGIN
  ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

  DROP POLICY IF EXISTS "categories_select_all" ON categories;
  CREATE POLICY "categories_select_all" ON categories
    FOR SELECT TO anon, authenticated USING (true);

  DROP POLICY IF EXISTS "categories_insert_auth" ON categories;
  CREATE POLICY "categories_insert_auth" ON categories
    FOR INSERT TO authenticated WITH CHECK (true);

  DROP POLICY IF EXISTS "categories_update_auth" ON categories;
  CREATE POLICY "categories_update_auth" ON categories
    FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
END;
$$;


-- ── 5. Outlets: Ensure readable ─────────────────────────────────────────

DO $$
BEGIN
  ALTER TABLE outlets ENABLE ROW LEVEL SECURITY;

  DROP POLICY IF EXISTS "outlets_select_all" ON outlets;
  CREATE POLICY "outlets_select_all" ON outlets
    FOR SELECT TO anon, authenticated USING (true);

  DROP POLICY IF EXISTS "outlets_update_auth" ON outlets;
  CREATE POLICY "outlets_update_auth" ON outlets
    FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
END;
$$;


-- ── 6. Stock Items: Ensure readable ─────────────────────────────────────

DO $$
BEGIN
  ALTER TABLE stock_items ENABLE ROW LEVEL SECURITY;

  DROP POLICY IF EXISTS "stock_items_select_all" ON stock_items;
  CREATE POLICY "stock_items_select_all" ON stock_items
    FOR SELECT TO anon, authenticated USING (true);

  DROP POLICY IF EXISTS "stock_items_insert_auth" ON stock_items;
  CREATE POLICY "stock_items_insert_auth" ON stock_items
    FOR INSERT TO authenticated WITH CHECK (true);

  DROP POLICY IF EXISTS "stock_items_update_auth" ON stock_items;
  CREATE POLICY "stock_items_update_auth" ON stock_items
    FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
END;
$$;


-- ── 7. Staff: Ensure readable (for login lookups) ───────────────────────

DO $$
BEGIN
  ALTER TABLE staff ENABLE ROW LEVEL SECURITY;

  DROP POLICY IF EXISTS "staff_select_all" ON staff;
  CREATE POLICY "staff_select_all" ON staff
    FOR SELECT TO anon, authenticated USING (true);

  DROP POLICY IF EXISTS "staff_update_auth" ON staff;
  CREATE POLICY "staff_update_auth" ON staff
    FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
END;
$$;


-- ── 8. Tables: Ensure readable ──────────────────────────────────────────

DO $$
BEGIN
  ALTER TABLE tables ENABLE ROW LEVEL SECURITY;

  DROP POLICY IF EXISTS "tables_select_all" ON tables;
  CREATE POLICY "tables_select_all" ON tables
    FOR SELECT TO anon, authenticated USING (true);

  DROP POLICY IF EXISTS "tables_update_auth" ON tables;
  CREATE POLICY "tables_update_auth" ON tables
    FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
END;
$$;


-- ── 9. Payment Settings: Ensure readable ────────────────────────────────

DO $$
BEGIN
  ALTER TABLE payment_settings ENABLE ROW LEVEL SECURITY;

  DROP POLICY IF EXISTS "payment_settings_select_all" ON payment_settings;
  CREATE POLICY "payment_settings_select_all" ON payment_settings
    FOR SELECT TO anon, authenticated USING (true);

  DROP POLICY IF EXISTS "payment_settings_upsert_auth" ON payment_settings;
  CREATE POLICY "payment_settings_upsert_auth" ON payment_settings
    FOR INSERT TO authenticated WITH CHECK (true);

  DROP POLICY IF EXISTS "payment_settings_update_auth" ON payment_settings;
  CREATE POLICY "payment_settings_update_auth" ON payment_settings
    FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
END;
$$;


-- ── 10. Link orphaned customers to main outlet ─────────────────────────

UPDATE customers
SET outlet_id = (SELECT id FROM outlets LIMIT 1)
WHERE outlet_id IS NULL
  AND EXISTS (SELECT 1 FROM outlets);
