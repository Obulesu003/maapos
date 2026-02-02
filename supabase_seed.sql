-- ============================================
-- MAA POS - Supabase SEED DATA
-- Run this AFTER the schema script
-- ============================================

-- 1. Create Default Outlet
INSERT INTO outlets (id, name, address, phone, gst_number) 
VALUES ('11111111-1111-1111-1111-111111111111', 'Main Branch', '123 Main St', '9876543210', 'GST12345')
ON CONFLICT (id) DO NOTHING;

-- 2. Create Admin User (Login: 9876543210 / 1234)
INSERT INTO staff (outlet_id, name, phone, pin, role)
VALUES ('11111111-1111-1111-1111-111111111111', 'Admin User', '9876543210', '1234', 'admin')
ON CONFLICT (phone) DO NOTHING;

-- 3. Create Categories
INSERT INTO categories (outlet_id, name, sort_order) VALUES
('11111111-1111-1111-1111-111111111111', 'Beverages', 1),
('11111111-1111-1111-1111-111111111111', 'Starters', 2),
('11111111-1111-1111-1111-111111111111', 'Main Course', 3);

-- 4. Create Stock Categories
INSERT INTO stock_categories (outlet_id, name, type, icon) VALUES
('11111111-1111-1111-1111-111111111111', 'Cigarettes', 'sellable', '🚬'),
('11111111-1111-1111-1111-111111111111', 'Vegetables', 'ingredient', '🥦');

-- 5. Create Sample Products
-- Need category IDs, so we use subqueries or just insert assuming order (UUIDs are random so this is tricky without variables).
-- We will use DO block for logic.

DO $$
DECLARE
    v_cat_bev UUID;
    v_cat_start UUID;
BEGIN
    SELECT id INTO v_cat_bev FROM categories WHERE name = 'Beverages' LIMIT 1;
    
    INSERT INTO products (outlet_id, category_id, name, price, description, is_veg, kitchen_station) VALUES
    ('11111111-1111-1111-1111-111111111111', v_cat_bev, 'Cappuccino', 150.00, 'Fresh brew', true, 'bar'),
    ('11111111-1111-1111-1111-111111111111', v_cat_bev, 'Mojito', 200.00, 'Virgin Mint', true, 'bar');
END $$;
