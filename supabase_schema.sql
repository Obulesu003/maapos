-- ============================================
-- MAA POS - Supabase SQL Schema
-- Run this in the Supabase SQL Editor
-- ============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- CORE TABLES
-- ============================================

-- Outlets
CREATE TABLE IF NOT EXISTS outlets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    address TEXT,
    phone VARCHAR(20),
    gst_number VARCHAR(20),
    is_active BOOLEAN DEFAULT true,
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Staff
CREATE TABLE IF NOT EXISTS staff (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID REFERENCES outlets(id),
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) UNIQUE,
    email VARCHAR(100),
    pin VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Categories
CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID REFERENCES outlets(id),
    name VARCHAR(100) NOT NULL,
    sort_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Stock Categories
CREATE TABLE IF NOT EXISTS stock_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID REFERENCES outlets(id),
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) DEFAULT 'sellable',
    icon VARCHAR(50),
    has_night_pricing BOOLEAN DEFAULT false,
    sort_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Stock Items
CREATE TABLE IF NOT EXISTS stock_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID REFERENCES outlets(id),
    category_id UUID REFERENCES stock_categories(id),
    category VARCHAR(50) NOT NULL,
    type VARCHAR(20) DEFAULT 'sellable',
    name VARCHAR(100) NOT NULL UNIQUE,
    sku VARCHAR(50),
    description TEXT,
    unit VARCHAR(20) NOT NULL DEFAULT 'pc',
    pieces_per_pack INT DEFAULT 1,
    current_stock DECIMAL(10,3) DEFAULT 0,
    min_stock INT DEFAULT 5,
    cost_price DECIMAL(10,2) DEFAULT 0,
    price_per_piece DECIMAL(10,2),
    sell_price DECIMAL(10,2) NOT NULL,
    night_surcharge_rs DECIMAL(10,2) DEFAULT 0,
    has_night_pricing BOOLEAN DEFAULT false,
    image_url TEXT,
    expiry_date TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Products
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID REFERENCES outlets(id),
    category_id UUID REFERENCES categories(id),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    is_veg BOOLEAN DEFAULT false,
    kitchen_station VARCHAR(20) DEFAULT 'hot',
    image_url TEXT,
    is_available BOOLEAN DEFAULT true,
    price_per_piece DECIMAL(10,2),
    pieces_per_pack INT DEFAULT 1,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Recipes
CREATE TABLE IF NOT EXISTS recipes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    ingredient_id UUID REFERENCES stock_items(id),
    quantity DECIMAL(10,3) NOT NULL
);

-- Tables
CREATE TABLE IF NOT EXISTS tables (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outlet_id UUID REFERENCES outlets(id),
    name VARCHAR(20) NOT NULL,
    capacity INT DEFAULT 4,
    section VARCHAR(50) DEFAULT 'indoor',
    status VARCHAR(20) DEFAULT 'vacant',
    current_order_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ... (Orders and Items omitted for brevity, no changes needed there) ...

-- ============================================
-- RPC FUNCTIONS (FOR ATOMIC OPERATIONS)
-- ============================================

-- Function to create an order and update inventory atomically
CREATE OR REPLACE FUNCTION create_order_with_inventory(
    p_outlet_id UUID,
    p_table_id UUID,
    p_staff_id UUID,
    p_order_type TEXT,
    p_subtotal DECIMAL,
    p_tax DECIMAL,
    p_total DECIMAL,
    p_payment_method TEXT,
    p_items JSONB
) RETURNS UUID AS $$
DECLARE
    v_order_id UUID;
    v_item RECORD;
    v_recipe RECORD;
    v_deduction DECIMAL(10,3);
    v_stock_pieces_per_pack INT;
BEGIN
    -- 1. Create Order
    INSERT INTO orders (outlet_id, table_id, staff_id, order_type, subtotal, tax_amount, total_amount, payment_method, payment_status, status)
    VALUES (p_outlet_id, p_table_id, p_staff_id, p_order_type, p_subtotal, p_tax, p_total, p_payment_method, 'completed', 'completed')
    RETURNING id INTO v_order_id;

    -- 2. Process Items
    FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(product_id UUID, product_name TEXT, quantity INT, unit_price DECIMAL, total_price DECIMAL, sale_unit TEXT)
    LOOP
        -- Insert Order Item
        INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, total_price, sale_unit)
        VALUES (v_order_id, v_item.product_id, v_item.product_name, v_item.quantity, v_item.unit_price, v_item.total_price, v_item.sale_unit);

        -- 3. Update Inventory based on Recipes
        FOR v_recipe IN SELECT ingredient_id, quantity FROM recipes WHERE product_id = v_item.product_id
        LOOP
            -- Get stock item details for unit conversion
            SELECT pieces_per_pack INTO v_stock_pieces_per_pack FROM stock_items WHERE id = v_recipe.ingredient_id;
            
            -- Logic:
            -- If Stock is 'Pack' (default) and we sell 'Pack' -> Deduct 1 * qty
            -- If Stock is 'Pack' and we sell 'Piece' -> Deduct (1/pieces_per_pack) * qty
            -- Using a simpler unified logic: Calculate everything in base Units of the Stock Item.
            -- Actually, simpler: 
            --   If p_sale_unit == 'pack', we are selling Packs. Deduct Qty.
            --   If p_sale_unit == 'piece', we are selling Pieces. Deduct Qty / PiecesInPack.
            
            IF v_item.sale_unit = 'pack' THEN
                 v_deduction := (v_item.quantity * v_recipe.quantity);
            ELSE
                 -- Selling pieces. 
                 -- If the Stock Item itself is tracked in Packs (pieces_per_pack > 1), we deduct fractional.
                 -- If Stock Item IS pieces (pieces_per_pack = 1/null), we deduct whole.
                 IF v_stock_pieces_per_pack > 1 THEN
                    v_deduction := (v_item.quantity * v_recipe.quantity) / v_stock_pieces_per_pack::DECIMAL;
                 ELSE
                    v_deduction := (v_item.quantity * v_recipe.quantity);
                 END IF;
            END IF;

            -- Update stock_items safely
            UPDATE stock_items 
            SET current_stock = current_stock - v_deduction 
            WHERE id = v_recipe.ingredient_id;

            -- Log transaction
            INSERT INTO inventory_transactions (outlet_id, stock_item_id, type, quantity, order_id, staff_id, notes)
            VALUES (p_outlet_id, v_recipe.ingredient_id, 'sale', -v_deduction, v_order_id, p_staff_id, 'POS Sale: ' || v_item.product_name || ' (' || v_item.sale_unit || ')');
        END LOOP;
    END LOOP;

    -- 4. Update Table Status
    IF p_table_id IS NOT NULL THEN
        UPDATE tables SET status = 'vacant', current_order_id = NULL WHERE id = p_table_id;
    END IF;

    RETURN v_order_id;
END;
$$ LANGUAGE plpgsql;

-- Stock Categories for Inventory
CREATE TABLE IF NOT EXISTS stock_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    type TEXT CHECK (type IN ('sellable', 'ingredient', 'both')) DEFAULT 'both',
    icon TEXT,
    has_night_pricing BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Pre-populate some defaults including Cigarettes as requested
INSERT INTO stock_categories (name, type) VALUES 
('Vegetables', 'ingredient'),
('Meat', 'ingredient'),
('Spices', 'ingredient'),
('Dairy', 'ingredient'),
('Packaging', 'ingredient'),
('Beverages', 'sellable'),
('Cigarettes', 'sellable')
ON CONFLICT (name) DO NOTHING;
