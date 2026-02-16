-- ============================================
-- Fix: Drop duplicate create_order_with_inventory overloads
-- PostgREST returns 300 Multiple Choices when multiple
-- function signatures exist with the same name
-- ============================================

-- Drop ALL existing overloads
DROP FUNCTION IF EXISTS public.create_order_with_inventory(uuid, uuid, uuid, uuid, text, numeric, numeric, numeric, text, jsonb);
DROP FUNCTION IF EXISTS public.create_order_with_inventory(uuid, uuid, uuid, text, numeric, numeric, numeric, text, jsonb, uuid);
DROP FUNCTION IF EXISTS public.create_order_with_inventory(uuid, uuid, uuid, text, numeric, numeric, numeric, text, jsonb);

-- Recreate with single correct signature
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
    v_loyalty_points INT;
BEGIN
    INSERT INTO orders (outlet_id, table_id, staff_id, customer_id, order_type, subtotal, tax_amount, total_amount, payment_method, payment_status, status)
    VALUES (p_outlet_id, p_table_id, p_staff_id, p_customer_id, p_order_type, p_subtotal, p_tax, p_total, p_payment_method, 'completed', 'completed')
    RETURNING id INTO v_order_id;

    FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(product_id UUID, product_name TEXT, quantity INT, unit_price DECIMAL, total_price DECIMAL, sale_unit TEXT, pieces_per_pack INT)
    LOOP
        INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, total_price, sale_unit)
        VALUES (v_order_id, v_item.product_id, v_item.product_name, v_item.quantity, v_item.unit_price, v_item.total_price, v_item.sale_unit);

        FOR v_recipe IN SELECT ingredient_id, quantity FROM recipes WHERE product_id = v_item.product_id
        LOOP
            SELECT pieces_per_pack INTO v_stock_pieces_per_pack FROM stock_items WHERE id = v_recipe.ingredient_id;
            v_stock_pieces_per_pack := COALESCE(v_item.pieces_per_pack, v_stock_pieces_per_pack, 1);

            IF v_item.sale_unit = 'pack' THEN
                 v_deduction := (v_item.quantity::DECIMAL * v_recipe.quantity::DECIMAL);
            ELSE
                 v_deduction := (v_item.quantity::DECIMAL * v_recipe.quantity::DECIMAL) / v_stock_pieces_per_pack::DECIMAL;
            END IF;

            UPDATE stock_items SET current_stock = current_stock - v_deduction, updated_at = NOW() WHERE id = v_recipe.ingredient_id;

            INSERT INTO inventory_transactions (outlet_id, stock_item_id, type, quantity, order_id, staff_id, notes)
            VALUES (p_outlet_id, v_recipe.ingredient_id, 'sale', -v_deduction, v_order_id, p_staff_id, 'POS Sale: ' || v_item.product_name || ' (' || v_item.sale_unit || ')');
        END LOOP;
    END LOOP;

    IF p_table_id IS NOT NULL THEN
        UPDATE tables SET status = 'vacant', current_order_id = NULL WHERE id = p_table_id;
    END IF;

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
