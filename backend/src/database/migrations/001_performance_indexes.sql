-- ============================================
-- MAA POS - Performance Optimization Indexes
-- Run this migration to add missing indexes
-- ============================================

-- Staff lookup by outlet + phone (login)
CREATE INDEX IF NOT EXISTS idx_staff_outlet_phone ON staff(outlet_id, phone);

-- Recipes lookup by product (auto-consumption)
CREATE INDEX IF NOT EXISTS idx_recipes_product ON recipes(product_id);

-- KOT status for kitchen display
CREATE INDEX IF NOT EXISTS idx_order_items_kot_status ON order_items(kot_status);

-- Order items by kitchen station (KDS filtering)
CREATE INDEX IF NOT EXISTS idx_order_items_station ON order_items(kitchen_station);

-- Tables by outlet and status (floor plan)
CREATE INDEX IF NOT EXISTS idx_tables_outlet_status ON tables(outlet_id, status);

-- Customers by outlet (for CRM)
CREATE INDEX IF NOT EXISTS idx_customers_outlet ON customers(outlet_id);

-- Audit logs by entity (for viewing history)
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

-- Shifts by staff and status
CREATE INDEX IF NOT EXISTS idx_shifts_staff_status ON shifts(staff_id, status);

-- Ingredients by outlet (inventory page)
CREATE INDEX IF NOT EXISTS idx_ingredients_outlet ON ingredients(outlet_id);

-- Products by outlet (menu loading)
CREATE INDEX IF NOT EXISTS idx_products_outlet ON products(outlet_id);

-- Orders by date range (reports)
CREATE INDEX IF NOT EXISTS idx_orders_date_range ON orders(outlet_id, created_at DESC);

-- Composite index for common order queries
CREATE INDEX IF NOT EXISTS idx_orders_outlet_status_date ON orders(outlet_id, status, created_at DESC);
