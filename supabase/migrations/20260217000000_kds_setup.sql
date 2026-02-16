-- ============================================================================
-- KDS Setup Migration
-- Creates kitchen_stations table, adds station column to order_items,
-- auto-populates station from products, and enables realtime.
-- ============================================================================

-- ── 1. Kitchen Stations table ──────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS kitchen_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  name VARCHAR(50) NOT NULL,
  emoji VARCHAR(10),
  display_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  target_tat_minutes INTEGER DEFAULT 10,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Seed default stations (idempotent — skip if they already exist)
INSERT INTO kitchen_stations (outlet_id, name, emoji, display_order, target_tat_minutes)
SELECT '11111111-1111-1111-1111-111111111111', name, emoji, display_order, tat
FROM (VALUES
  ('Grill',   '🔥', 1, 15),
  ('Fryer',   '🍟', 2, 10),
  ('Salad',   '🥗', 3, 5),
  ('Drinks',  '🍹', 4, 3),
  ('Expo',    '✅', 5, 2)
) AS v(name, emoji, display_order, tat)
WHERE NOT EXISTS (
  SELECT 1 FROM kitchen_stations
  WHERE outlet_id = '11111111-1111-1111-1111-111111111111'
);


-- ── 2. Add station column to order_items ───────────────────────────────────

ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS station VARCHAR(50) DEFAULT 'general';

ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'pending';


-- ── 3. Add kitchen_station column to products (if missing) ─────────────────

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS kitchen_station VARCHAR(50) DEFAULT 'general';


-- ── 4. Backfill station on existing order_items from their product ─────────

UPDATE order_items oi
SET station = p.kitchen_station
FROM products p
WHERE oi.product_id = p.id
  AND (oi.station IS NULL OR oi.station = 'general')
  AND p.kitchen_station IS NOT NULL
  AND p.kitchen_station != 'general';


-- ── 5. Trigger: auto-copy station from product on order_item insert ────────

CREATE OR REPLACE FUNCTION set_order_item_station()
RETURNS TRIGGER AS $$
BEGIN
  -- If station not explicitly set, copy from the product
  IF NEW.station IS NULL OR NEW.station = 'general' THEN
    SELECT kitchen_station INTO NEW.station
    FROM products
    WHERE id = NEW.product_id;
  END IF;

  -- Default to 'general' if product has no station
  IF NEW.station IS NULL THEN
    NEW.station := 'general';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_set_order_item_station ON order_items;

CREATE TRIGGER trg_set_order_item_station
  BEFORE INSERT ON order_items
  FOR EACH ROW
  EXECUTE FUNCTION set_order_item_station();


-- ── 6. Update the create_order_v3 RPC to pass station ──────────────────────
-- (The existing RPC inserts order_items without station — the trigger handles it)
-- No RPC change needed since the trigger fires on INSERT automatically.


-- ── 7. KDS Credentials view ────────────────────────────────────────────────

DROP VIEW IF EXISTS kds_stations_view;
CREATE OR REPLACE VIEW kds_stations_view AS
SELECT
  ks.id,
  ks.id AS station_id,
  ks.name AS station_name,
  COALESCE(ks.emoji, '') AS emoji,
  'station' AS role,
  ks.is_active,
  NULL::TIMESTAMPTZ AS last_login_at,
  0 AS login_count
FROM kitchen_stations ks
WHERE ks.is_active = true;


-- ── 8. Enable Supabase Realtime on KDS tables ─────────────────────────────

DO $$
BEGIN
  -- Enable realtime for orders
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE orders;
  END IF;

  -- Enable realtime for order_items
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'order_items'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE order_items;
  END IF;

  -- Enable realtime for kitchen_stations
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'kitchen_stations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE kitchen_stations;
  END IF;

  -- Enable realtime for khata_entries (udhar/credit updates)
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'khata_entries'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE khata_entries;
  END IF;

  -- Enable realtime for customers (credit limit changes)
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'customers'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE customers;
  END IF;
END;
$$;


-- ── 9. RLS on kitchen_stations ─────────────────────────────────────────────

ALTER TABLE kitchen_stations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "kitchen_stations_select" ON kitchen_stations;
CREATE POLICY "kitchen_stations_select"
  ON kitchen_stations FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "kitchen_stations_insert" ON kitchen_stations;
CREATE POLICY "kitchen_stations_insert"
  ON kitchen_stations FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "kitchen_stations_update" ON kitchen_stations;
CREATE POLICY "kitchen_stations_update"
  ON kitchen_stations FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "kitchen_stations_delete" ON kitchen_stations;
CREATE POLICY "kitchen_stations_delete"
  ON kitchen_stations FOR DELETE
  TO authenticated
  USING (true);


-- ── 10. Index for fast station filtering ───────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_order_items_station ON order_items (station);
CREATE INDEX IF NOT EXISTS idx_order_items_status ON order_items (status);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_products_kitchen_station ON products (kitchen_station);
