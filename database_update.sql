-- ============================================
-- MAA POS - Missing Tables Update
-- Run this in Supabase SQL Editor to enable Shifts and Purchase Orders
-- ============================================

-- 1. Shifts Table
CREATE TABLE IF NOT EXISTS shifts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID REFERENCES outlets(id),
    staff_id UUID REFERENCES staff(id),
    opened_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    closed_at TIMESTAMP WITH TIME ZONE,
    opening_cash DECIMAL(10,2) DEFAULT 0,
    closing_cash DECIMAL(10,2) DEFAULT 0,
    actual_cash DECIMAL(10,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'open', -- 'open', 'closed'
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 1.5. Stock Variants Table (Missing in original schema)
CREATE TABLE IF NOT EXISTS stock_variants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    stock_item_id UUID REFERENCES stock_items(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    current_stock DECIMAL(10,3) DEFAULT 0,
    pieces_per_pack INT DEFAULT 1,
    sell_price DECIMAL(10,2) DEFAULT 0,
    sku VARCHAR(50),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Purchase Orders Table
CREATE TABLE IF NOT EXISTS purchase_orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID REFERENCES outlets(id),
    supplier_id UUID, -- For future Supplier management
    supplier_name VARCHAR(100),
    status VARCHAR(20) DEFAULT 'draft', -- 'draft', 'ordered', 'received', 'cancelled'
    total_amount DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Purchase Order Items Table
CREATE TABLE IF NOT EXISTS purchase_order_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    purchase_order_id UUID REFERENCES purchase_orders(id) ON DELETE CASCADE,
    stock_item_id UUID REFERENCES stock_items(id),
    quantity DECIMAL(10,3) NOT NULL,
    unit_cost DECIMAL(10,2) NOT NULL,
    total_cost DECIMAL(10,2) GENERATED ALWAYS AS (quantity * unit_cost) STORED
);

-- 4. Inventory Transactions (Ensure it exists if it was missing)
CREATE TABLE IF NOT EXISTS inventory_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID REFERENCES outlets(id),
    stock_item_id UUID REFERENCES stock_items(id),
    variant_id UUID REFERENCES stock_variants(id),
    order_id UUID REFERENCES orders(id),
    staff_id UUID REFERENCES staff(id),
    type VARCHAR(20) NOT NULL, -- 'sale', 'purchase', 'wastage', 'adjustment'
    quantity DECIMAL(10,3) NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Enable RLS (Safe to run multiple times)
alter table shifts enable row level security;
alter table purchase_orders enable row level security;
alter table purchase_order_items enable row level security;
alter table inventory_transactions enable row level security;

-- Policies (Drop first to avoid 'already exists' error)
DROP POLICY IF EXISTS "Public access" ON shifts;
create policy "Public access" on shifts for all using (true);

DROP POLICY IF EXISTS "Public access" ON purchase_orders;
create policy "Public access" on purchase_orders for all using (true);

DROP POLICY IF EXISTS "Public access" ON purchase_order_items;
create policy "Public access" on purchase_order_items for all using (true);

DROP POLICY IF EXISTS "Public access" ON inventory_transactions;
create policy "Public access" on inventory_transactions for all using (true);

-- 6. Ensure Realtime is enabled for these tables so POS updates instantly
-- Note: 'supabase_realtime' is the default publication name
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'products') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE products;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'categories') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE categories;
  END IF;
END $$;
