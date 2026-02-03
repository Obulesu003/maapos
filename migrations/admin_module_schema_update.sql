-- ============================================
-- 1. Updates for Outlets (Settings)
-- Matches api.ts expectations for discrete columns
-- ============================================
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'INR';
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'Asia/Kolkata';
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS tax_rate DECIMAL(5,2) DEFAULT 5.00;
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS service_charge_rate DECIMAL(5,2) DEFAULT 0.00;
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS printer_enabled BOOLEAN DEFAULT FALSE;
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS kds_enabled BOOLEAN DEFAULT FALSE;
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS aggregator_enabled BOOLEAN DEFAULT FALSE;

-- ============================================
-- 2. Updates for Staff
-- ============================================
ALTER TABLE staff ADD COLUMN IF NOT EXISTS pin TEXT;

-- ============================================
-- 3. Create Purchase Orders Tables
-- ============================================
CREATE TABLE IF NOT EXISTS purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID REFERENCES outlets(id),
    supplier_name TEXT NOT NULL,
    status TEXT DEFAULT 'draft', -- draft, ordered, received, cancelled
    total_amount DECIMAL(12,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_order_id UUID REFERENCES purchase_orders(id) ON DELETE CASCADE,
    stock_item_id UUID REFERENCES stock_items(id),
    quantity DECIMAL(10,3) NOT NULL,
    unit_cost DECIMAL(10,2) NOT NULL,
    total_cost DECIMAL(12,2) NOT NULL
);
