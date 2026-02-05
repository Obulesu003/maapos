-- ========================================================
-- CONSOLIDATED FIX: All POS & Inventory Fixes in One Script
-- Run this in Supabase SQL Editor
-- ========================================================

-- 1. DROP DUPLICATE RPC FUNCTIONS
DROP FUNCTION IF EXISTS public.create_order_with_inventory(uuid, uuid, uuid, uuid, text, numeric, numeric, numeric, text, jsonb);
DROP FUNCTION IF EXISTS public.create_order_with_inventory(uuid, uuid, uuid, text, numeric, numeric, numeric, text, jsonb, uuid);

-- 2. CREATE SURGE CONFIG TABLE
CREATE TABLE IF NOT EXISTS surge_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  is_enabled BOOLEAN DEFAULT true,
  surge_percentage INTEGER DEFAULT 20,
  start_hour INTEGER DEFAULT 0,
  end_hour INTEGER DEFAULT 6,
  excluded_categories TEXT[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

INSERT INTO surge_config (is_enabled, surge_percentage, start_hour, end_hour)
SELECT true, 20, 0, 6
WHERE NOT EXISTS (SELECT 1 FROM surge_config);

-- 3. UPDATE SCHEMA
ALTER TABLE customers ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS total_spent DECIMAL(12,2) DEFAULT 0;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS loyalty_points INTEGER DEFAULT 0;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS visit_count INTEGER DEFAULT 0;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS last_visit TIMESTAMP WITH TIME ZONE;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

ALTER TABLE products ADD COLUMN IF NOT EXISTS price_per_piece DECIMAL(10,2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS pieces_per_pack INTEGER DEFAULT 1;
ALTER TABLE products ADD COLUMN IF NOT EXISTS night_surcharge_rs DECIMAL(10,2) DEFAULT 0;

ALTER TABLE staff ADD COLUMN IF NOT EXISTS pin TEXT;
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'INR';
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'Asia/Kolkata';
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS tax_rate DECIMAL(5,2) DEFAULT 5.00;
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS printer_enabled BOOLEAN DEFAULT FALSE;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS sale_unit TEXT DEFAULT 'piece';

-- 4. CREATE THE MASTER ORDER RPC (WITH VARIANT STOCK SUPPORT)
CREATE OR REPLACE FUNCTION create_order_with_inventory(
    p_outlet_id UUID,
    p_table_id UUID,
    p_staff_id UUID,
    p_order_type TEXT,
    p_subtotal DECIMAL,
    p_tax DECIMAL,
    p_total DECIMAL,
    p_payment_method TEXT,
    p_items JSONB,
    p_customer_id UUID DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    v_order_id UUID;
    v_item RECORD;
    v_recipe RECORD;
    v_deduction DECIMAL(10,3);
    v_stock_pieces_per_pack INT;
    v_variant_pieces_per_pack INT;
    v_loyalty_points INT;
    v_has_variant BOOLEAN;
    v_variant_id UUID;
    v_deduction_pieces DECIMAL(10,3);
BEGIN
    -- Create Order
    INSERT INTO orders (outlet_id, table_id, staff_id, customer_id, order_type, subtotal, tax_amount, total_amount, payment_method, payment_status, status)
    VALUES (p_outlet_id, p_table_id, p_staff_id, p_customer_id, p_order_type, p_subtotal, p_tax, p_total, p_payment_method, 'completed', 'completed')
    RETURNING id INTO v_order_id;

    -- Process Items
    FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(product_id UUID, product_name TEXT, quantity INT, unit_price DECIMAL, total_price DECIMAL, sale_unit TEXT, pieces_per_pack INT, variant_id UUID)
    LOOP
        INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, total_price, sale_unit)
        VALUES (v_order_id, v_item.product_id, v_item.product_name, v_item.quantity, v_item.unit_price, v_item.total_price, v_item.sale_unit);

        -- Check if this item has a variant
        v_variant_id := v_item.variant_id;
        v_has_variant := v_variant_id IS NOT NULL;

        -- Update Inventory based on Recipes
        FOR v_recipe IN SELECT ingredient_id, quantity FROM recipes WHERE product_id = v_item.product_id
        LOOP
            -- Get pieces_per_pack from stock item
            SELECT pieces_per_pack INTO v_stock_pieces_per_pack FROM stock_items WHERE id = v_recipe.ingredient_id;
            
            -- If variant specified, get its pieces_per_pack
            IF v_has_variant THEN
                SELECT pieces_per_pack INTO v_variant_pieces_per_pack FROM stock_variants WHERE id = v_variant_id;
                v_stock_pieces_per_pack := COALESCE(v_variant_pieces_per_pack, v_stock_pieces_per_pack, 1);
            ELSE
                v_stock_pieces_per_pack := COALESCE(v_item.pieces_per_pack, v_stock_pieces_per_pack, 1);
            END IF;

            -- 1. Calculate TOTAL PIECES to deduct
            IF v_item.sale_unit = 'pack' THEN
                 v_deduction_pieces := (v_item.quantity::DECIMAL * v_recipe.quantity::DECIMAL * v_stock_pieces_per_pack::DECIMAL);
            ELSE
                 -- Sale unit is pieces
                 v_deduction_pieces := (v_item.quantity::DECIMAL * v_recipe.quantity::DECIMAL);
            END IF;

            -- 2. Apply deduction to correct target (Variant or Main Item)
            IF v_has_variant THEN
                 -- Get Variant's specific pack size
                 SELECT pieces_per_pack INTO v_variant_pieces_per_pack FROM stock_variants WHERE id = v_variant_id;
                 v_variant_pieces_per_pack := COALESCE(v_variant_pieces_per_pack, 1);
                 
                 -- Convert pieces to Variant's Pack Units
                 -- e.g. 1 piece / 10 ppp = 0.1 packs deducted
                 v_deduction := v_deduction_pieces / v_variant_pieces_per_pack::DECIMAL;

                -- Deduct from variant stock
                UPDATE stock_variants SET current_stock = current_stock - v_deduction, updated_at = NOW() WHERE id = v_variant_id;
                
                -- Recalculate main stock as SUM of variant stocks
                UPDATE stock_items SET 
                    current_stock = (SELECT COALESCE(SUM(current_stock), 0) FROM stock_variants WHERE stock_item_id = v_recipe.ingredient_id AND is_active = true),
                    updated_at = NOW() 
                WHERE id = v_recipe.ingredient_id;
            ELSE
                -- No variant: Deduct from Main Stock
                -- Convert pieces to Main Item's Pack Units
                -- e.g. 1 piece / 20 ppp = 0.05 packs deducted
                v_deduction := v_deduction_pieces / v_stock_pieces_per_pack::DECIMAL;

                UPDATE stock_items SET current_stock = current_stock - v_deduction, updated_at = NOW() WHERE id = v_recipe.ingredient_id;
            END IF;

            INSERT INTO inventory_transactions (outlet_id, stock_item_id, type, quantity, order_id, staff_id, notes)
            VALUES (p_outlet_id, v_recipe.ingredient_id, 'sale', -v_deduction, v_order_id, p_staff_id, 'POS Sale: ' || v_item.product_name || ' (' || v_item.sale_unit || ')');
        END LOOP;
    END LOOP;

    -- Update Table Status
    IF p_table_id IS NOT NULL THEN
        UPDATE tables SET status = 'vacant', current_order_id = NULL WHERE id = p_table_id;
    END IF;

    -- Update Customer Loyalty
    IF p_customer_id IS NOT NULL THEN
        v_loyalty_points := FLOOR(p_total / 10);
        UPDATE customers SET 
            total_spent = COALESCE(total_spent, 0) + p_total,
            loyalty_points = COALESCE(loyalty_points, 0) + v_loyalty_points,
            visit_count = COALESCE(visit_count, 0) + 1,
            last_visit = NOW(),
            updated_at = NOW()
        WHERE id = p_customer_id;
    END IF;

    RETURN v_order_id;
END;
$$ LANGUAGE plpgsql;

-- 5. FIX GOLD FLAKE KINGS SPECIFICALLY
UPDATE products SET pieces_per_pack = 20 WHERE id = '15f61528-08b8-4f3b-8410-1814149f9c85';
UPDATE stock_items SET pieces_per_pack = 20 WHERE id = '21d1d1e4-996c-4252-95f0-0893422ce983';

-- 6. FIX ALL CIGARETTES WITH pieces_per_pack = 1
UPDATE stock_items SET pieces_per_pack = 20 WHERE name ILIKE '%kings%' AND pieces_per_pack = 1;
UPDATE products SET pieces_per_pack = 20 WHERE category_id IN (SELECT id FROM categories WHERE name ILIKE '%cigarette%') AND pieces_per_pack = 1;

-- 7. CLEANUP SOFT-DELETED STOCK ITEMS (They block new items with same name!)
-- Delete in order of foreign key dependencies
DELETE FROM inventory_transactions WHERE stock_item_id IN (SELECT id FROM stock_items WHERE is_active = false);
DELETE FROM stock_variants WHERE stock_item_id IN (SELECT id FROM stock_items WHERE is_active = false);
DELETE FROM recipes WHERE ingredient_id IN (SELECT id FROM stock_items WHERE is_active = false);
DELETE FROM stock_items WHERE is_active = false;

-- DONE! 🎉
SELECT 'All fixes applied successfully!' AS status;
