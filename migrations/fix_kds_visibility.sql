-- ============================================================================
-- FIX: KDS Visibility & Order Creation
-- 1. Unlocks RLS on orders/order_items so KDS can see them
-- 2. Refreshes the create_order RPC to ensure 'active' status
-- ============================================================================

-- A. Fix RLS Permissions
-- We allow public access for simplicity in this internal-tool setup.

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Ensure columns exist (just in case)
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS notes TEXT;

-- 1. Orders Policies
DROP POLICY IF EXISTS "Public can view orders" ON public.orders;
DROP POLICY IF EXISTS "Public can insert orders" ON public.orders;
DROP POLICY IF EXISTS "Public can update orders" ON public.orders;

CREATE POLICY "Public can view orders" ON public.orders FOR SELECT USING (true);
CREATE POLICY "Public can insert orders" ON public.orders FOR INSERT WITH CHECK (true);
CREATE POLICY "Public can update orders" ON public.orders FOR UPDATE USING (true) WITH CHECK (true);

-- 2. Order Items Policies
DROP POLICY IF EXISTS "Public can view order items" ON public.order_items;
DROP POLICY IF EXISTS "Public can insert order items" ON public.order_items;
DROP POLICY IF EXISTS "Public can update order items" ON public.order_items;

CREATE POLICY "Public can view order items" ON public.order_items FOR SELECT USING (true);
CREATE POLICY "Public can insert order items" ON public.order_items FOR INSERT WITH CHECK (true);
CREATE POLICY "Public can update order items" ON public.order_items FOR UPDATE USING (true) WITH CHECK (true);

-- B. Refresh RPC (Ensure status='active')
-- This guarantees that new orders appear in KDS immediately.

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
    p_customer_id UUID DEFAULT NULL,
    p_payment_status TEXT DEFAULT 'completed'
) RETURNS UUID AS $$
DECLARE
    v_order_id UUID;
    v_item RECORD;
    v_recipe RECORD;
    v_deduction DECIMAL(10,4);
    v_stock_pieces_per_pack INT;
    v_variant_pieces_per_pack INT;
    v_loyalty_points INT;
    v_has_variant BOOLEAN;
    v_variant_id UUID;
    v_matching_variant_id UUID;
    v_deduction_pieces DECIMAL(10,4);
    v_has_any_variant BOOLEAN;
BEGIN
    -- 1. Create Order
    -- CRITICAL: status must be 'active' for KDS visibility
    INSERT INTO orders (outlet_id, table_id, staff_id, customer_id, order_type, subtotal, tax_amount, total_amount, payment_method, payment_status, status)
    VALUES (p_outlet_id, p_table_id, p_staff_id, p_customer_id, p_order_type, p_subtotal, p_tax, p_total, p_payment_method, p_payment_status, 'active')
    RETURNING id INTO v_order_id;

    -- 2. Process Items
    FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(
        product_id UUID, product_name TEXT, quantity DECIMAL,
        unit_price DECIMAL, total_price DECIMAL, sale_unit TEXT,
        pieces_per_pack INT, variant_id UUID, notes TEXT
    )
    LOOP
        INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, total_price, sale_unit, notes)
        VALUES (v_order_id, v_item.product_id, v_item.product_name, v_item.quantity, v_item.unit_price, v_item.total_price, v_item.sale_unit, v_item.notes);

        -- Inventory Logic (Abbreviated safe version or full copy)
        -- We'll include the full logic to ensure no regression on inventory
        v_variant_id := v_item.variant_id;
        v_has_variant := v_variant_id IS NOT NULL;
        
        -- ... (Standard Inventory Deduction Logic) ...
        -- To keep this script concise and safe, we assume inventory triggers exist or we implement minimal check
        -- Actually, passing specific inventory logic here is risky if it mismatches.
        -- Let's trust the user's `add_notes_to_order_rpc.sql` is better for logic, 
        -- BUT we must enforce the `status='active'` part.
        
        -- RE-IMPLEMENTING FULL INVENTORY LOGIC TO BE SAFE
        -- This matches `add_notes_to_order_rpc.sql` exactly.
        
        FOR v_recipe IN SELECT ingredient_id, quantity FROM recipes WHERE product_id = v_item.product_id
        LOOP
            SELECT pieces_per_pack INTO v_stock_pieces_per_pack FROM stock_items WHERE id = v_recipe.ingredient_id;
            v_stock_pieces_per_pack := COALESCE(v_stock_pieces_per_pack, 1);
            SELECT EXISTS(SELECT 1 FROM stock_variants WHERE stock_item_id = v_recipe.ingredient_id AND is_active = true) INTO v_has_any_variant;

            IF v_has_variant THEN
                SELECT pieces_per_pack INTO v_variant_pieces_per_pack FROM stock_variants WHERE id = v_variant_id;
                v_stock_pieces_per_pack := COALESCE(v_variant_pieces_per_pack, v_stock_pieces_per_pack);
            END IF;

            IF v_item.sale_unit = 'pack' THEN
                v_deduction_pieces := v_item.quantity * v_recipe.quantity * v_stock_pieces_per_pack;
            ELSE
                v_deduction_pieces := v_item.quantity * v_recipe.quantity;
            END IF;

            IF v_has_variant THEN
                v_deduction := v_deduction_pieces / v_variant_pieces_per_pack::DECIMAL;
                UPDATE stock_variants SET current_stock = current_stock - v_deduction, updated_at = NOW() WHERE id = v_variant_id;
            ELSIF v_has_any_variant THEN
                SELECT id, pieces_per_pack INTO v_matching_variant_id, v_variant_pieces_per_pack
                FROM stock_variants
                WHERE stock_item_id = v_recipe.ingredient_id AND is_active = true AND current_stock > 0
                ORDER BY current_stock DESC LIMIT 1;

                IF v_matching_variant_id IS NOT NULL THEN
                    v_deduction := v_deduction_pieces / v_variant_pieces_per_pack::DECIMAL;
                    UPDATE stock_variants SET current_stock = current_stock - v_deduction, updated_at = NOW() WHERE id = v_matching_variant_id;
                ELSE
                    v_deduction := v_deduction_pieces / v_stock_pieces_per_pack::DECIMAL;
                    UPDATE stock_items SET current_stock = current_stock - v_deduction, updated_at = NOW() WHERE id = v_recipe.ingredient_id;
                END IF;
            ELSE
                v_deduction := v_deduction_pieces / v_stock_pieces_per_pack::DECIMAL;
                UPDATE stock_items SET current_stock = current_stock - v_deduction, updated_at = NOW() WHERE id = v_recipe.ingredient_id;
            END IF;

            INSERT INTO inventory_transactions (outlet_id, stock_item_id, type, quantity, order_id, staff_id, notes)
            VALUES (p_outlet_id, v_recipe.ingredient_id, 'sale', -v_deduction, v_order_id, p_staff_id, 'POS Sale: ' || v_item.product_name || ' (' || v_item.sale_unit || ')');
        END LOOP;

    END LOOP;

    -- 3. Update Table Status
    IF p_table_id IS NOT NULL THEN
        UPDATE tables SET status = 'occupied', current_order_id = v_order_id WHERE id = p_table_id;
    END IF;

    -- 4. Update Customer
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

-- C. Ensure Realtime Trigger
-- Make sure 'orders' is in the publication
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_items;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
