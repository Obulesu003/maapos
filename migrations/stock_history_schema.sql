-- ============================================================================
-- STOCK HISTORY MANAGEMENT SYSTEM - Database Schema
-- Run this in Supabase SQL Editor
-- ============================================================================

-- ============================================================================
-- TABLE 1: stock_history - Tracks ALL stock movements
-- ============================================================================

CREATE TABLE IF NOT EXISTS stock_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stock_item_id UUID NOT NULL REFERENCES stock_items(id) ON DELETE CASCADE,
    variant_id UUID REFERENCES stock_variants(id) ON DELETE SET NULL,
    
    -- Action Details
    action_type TEXT NOT NULL CHECK (action_type IN ('sale', 'restock', 'wastage', 'adjustment', 'transfer', 'initial')),
    
    -- Quantity Tracking
    quantity_before NUMERIC(10, 4) NOT NULL DEFAULT 0,
    quantity_after NUMERIC(10, 4) NOT NULL DEFAULT 0,
    quantity_change NUMERIC(10, 4) NOT NULL DEFAULT 0,
    
    -- Financial Snapshot (at time of action)
    unit_cost NUMERIC(10, 2),
    unit_price NUMERIC(10, 2),
    
    -- Context
    staff_id UUID REFERENCES staff(id),
    order_id UUID REFERENCES orders(id),
    notes TEXT,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_stock_history_item ON stock_history(stock_item_id);
CREATE INDEX IF NOT EXISTS idx_stock_history_date ON stock_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_history_type ON stock_history(action_type);
CREATE INDEX IF NOT EXISTS idx_stock_history_staff ON stock_history(staff_id);

-- ============================================================================
-- TABLE 2: price_history - Tracks price changes
-- ============================================================================

CREATE TABLE IF NOT EXISTS price_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stock_item_id UUID NOT NULL REFERENCES stock_items(id) ON DELETE CASCADE,
    
    -- Price Changes
    old_cost_price NUMERIC(10, 2),
    new_cost_price NUMERIC(10, 2),
    old_sell_price NUMERIC(10, 2),
    new_sell_price NUMERIC(10, 2),
    old_price_per_piece NUMERIC(10, 2),
    new_price_per_piece NUMERIC(10, 2),
    
    -- Context
    changed_by UUID REFERENCES staff(id),
    reason TEXT,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_price_history_item ON price_history(stock_item_id);
CREATE INDEX IF NOT EXISTS idx_price_history_date ON price_history(created_at DESC);

-- ============================================================================
-- TABLE 3: stock_alerts - Configurable alerts
-- ============================================================================

CREATE TABLE IF NOT EXISTS stock_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stock_item_id UUID REFERENCES stock_items(id) ON DELETE CASCADE,
    outlet_id UUID REFERENCES outlets(id),
    
    -- Alert Configuration
    alert_type TEXT NOT NULL CHECK (alert_type IN ('low_stock', 'no_movement', 'expiry', 'margin_warning')),
    threshold NUMERIC(10, 2) NOT NULL,
    days_threshold INTEGER, -- For no_movement alerts
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    is_triggered BOOLEAN DEFAULT false,
    last_triggered_at TIMESTAMP WITH TIME ZONE,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stock_alerts_item ON stock_alerts(stock_item_id);
CREATE INDEX IF NOT EXISTS idx_stock_alerts_active ON stock_alerts(is_active, is_triggered);

-- ============================================================================
-- TRIGGER: Auto-log stock changes to stock_history
-- ============================================================================

CREATE OR REPLACE FUNCTION log_stock_change()
RETURNS TRIGGER AS $$
DECLARE
    v_action_type TEXT;
    v_notes TEXT;
BEGIN
    -- Determine action type based on context
    IF TG_OP = 'INSERT' THEN
        v_action_type := 'initial';
        v_notes := 'Initial stock entry';
    ELSIF NEW.current_stock > OLD.current_stock THEN
        v_action_type := 'restock';
        v_notes := 'Stock increased';
    ELSIF NEW.current_stock < OLD.current_stock THEN
        v_action_type := 'sale'; -- Could be sale, wastage, or adjustment
        v_notes := 'Stock decreased';
    ELSE
        RETURN NEW; -- No change in stock
    END IF;

    INSERT INTO stock_history (
        stock_item_id,
        action_type,
        quantity_before,
        quantity_after,
        quantity_change,
        unit_cost,
        unit_price,
        notes
    ) VALUES (
        NEW.id,
        v_action_type,
        COALESCE(OLD.current_stock, 0),
        NEW.current_stock,
        NEW.current_stock - COALESCE(OLD.current_stock, 0),
        NEW.cost_price,
        NEW.sell_price,
        v_notes
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_log_stock_change ON stock_items;
CREATE TRIGGER trigger_log_stock_change
AFTER INSERT OR UPDATE OF current_stock ON stock_items
FOR EACH ROW EXECUTE FUNCTION log_stock_change();

-- ============================================================================
-- TRIGGER: Auto-log variant stock changes
-- ============================================================================

CREATE OR REPLACE FUNCTION log_variant_stock_change()
RETURNS TRIGGER AS $$
DECLARE
    v_action_type TEXT;
    v_notes TEXT;
    v_stock_item_id UUID;
BEGIN
    -- Get parent stock item
    SELECT stock_item_id INTO v_stock_item_id FROM stock_variants WHERE id = NEW.id;
    
    IF TG_OP = 'INSERT' THEN
        v_action_type := 'initial';
        v_notes := 'Initial variant stock: ' || NEW.name;
    ELSIF NEW.current_stock > OLD.current_stock THEN
        v_action_type := 'restock';
        v_notes := 'Variant restocked: ' || NEW.name;
    ELSIF NEW.current_stock < OLD.current_stock THEN
        v_action_type := 'sale';
        v_notes := 'Variant sold: ' || NEW.name;
    ELSE
        RETURN NEW;
    END IF;

    INSERT INTO stock_history (
        stock_item_id,
        variant_id,
        action_type,
        quantity_before,
        quantity_after,
        quantity_change,
        unit_price,
        notes
    ) VALUES (
        NEW.stock_item_id,
        NEW.id,
        v_action_type,
        COALESCE(OLD.current_stock, 0),
        NEW.current_stock,
        NEW.current_stock - COALESCE(OLD.current_stock, 0),
        NEW.sell_price,
        v_notes
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_log_variant_stock_change ON stock_variants;
CREATE TRIGGER trigger_log_variant_stock_change
AFTER INSERT OR UPDATE OF current_stock ON stock_variants
FOR EACH ROW EXECUTE FUNCTION log_variant_stock_change();

-- ============================================================================
-- TRIGGER: Auto-log price changes
-- ============================================================================

CREATE OR REPLACE FUNCTION log_price_change()
RETURNS TRIGGER AS $$
BEGIN
    -- Only log if prices actually changed
    IF OLD.cost_price IS DISTINCT FROM NEW.cost_price 
       OR OLD.sell_price IS DISTINCT FROM NEW.sell_price 
       OR OLD.price_per_piece IS DISTINCT FROM NEW.price_per_piece THEN
        
        INSERT INTO price_history (
            stock_item_id,
            old_cost_price,
            new_cost_price,
            old_sell_price,
            new_sell_price,
            old_price_per_piece,
            new_price_per_piece,
            reason
        ) VALUES (
            NEW.id,
            OLD.cost_price,
            NEW.cost_price,
            OLD.sell_price,
            NEW.sell_price,
            OLD.price_per_piece,
            NEW.price_per_piece,
            'Price updated'
        );
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_log_price_change ON stock_items;
CREATE TRIGGER trigger_log_price_change
AFTER UPDATE OF cost_price, sell_price, price_per_piece ON stock_items
FOR EACH ROW EXECUTE FUNCTION log_price_change();

-- ============================================================================
-- HELPER VIEW: Stock insights summary
-- ============================================================================

CREATE OR REPLACE VIEW stock_insights AS
SELECT 
    s.id,
    s.name,
    s.category,
    s.current_stock,
    s.cost_price,
    s.sell_price,
    s.min_stock,
    
    -- Value calculations
    (s.current_stock * s.cost_price) as stock_value_cost,
    (s.current_stock * s.sell_price) as stock_value_retail,
    (s.current_stock * (s.sell_price - s.cost_price)) as potential_profit,
    
    -- Alert status
    CASE WHEN s.current_stock <= s.min_stock THEN true ELSE false END as is_low_stock,
    
    -- Last movement
    (SELECT MAX(created_at) FROM stock_history WHERE stock_item_id = s.id) as last_movement,
    
    -- Movement count (last 30 days)
    (SELECT COUNT(*) FROM stock_history 
     WHERE stock_item_id = s.id 
     AND created_at > NOW() - INTERVAL '30 days') as movements_30d,
     
    -- Total sold (last 30 days)
    (SELECT COALESCE(SUM(ABS(quantity_change)), 0) FROM stock_history 
     WHERE stock_item_id = s.id 
     AND action_type = 'sale'
     AND created_at > NOW() - INTERVAL '30 days') as sold_30d

FROM stock_items s
WHERE s.is_active = true;

-- ============================================================================
-- DONE!
-- ============================================================================
SELECT 'STOCK HISTORY SCHEMA CREATED SUCCESSFULLY' AS status;
