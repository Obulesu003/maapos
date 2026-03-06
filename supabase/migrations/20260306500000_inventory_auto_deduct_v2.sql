-- ============================================================================
-- Inventory Auto-Deduct v2
-- Fix 1: Variant-level stock deduction (stock_variants.current_stock)
-- Fix 2: Direct stock deduction for simple sellable items (no recipe needed)
-- ============================================================================

-- ── 1. Add stock_item_id to products (direct link, no recipe required) ──────

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS stock_item_id UUID REFERENCES stock_items(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_products_stock_item_id ON products(stock_item_id)
  WHERE stock_item_id IS NOT NULL;


-- ── 2. Update RPC: variant deduction + direct stock_item_id fallback ─────────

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
    v_recipe_found BOOLEAN;
    v_direct_stock_item_id UUID;
BEGIN
    -- payment_status = 'completed' (money received)
    -- status = 'pending' (KDS picks this up)
    INSERT INTO orders (outlet_id, table_id, staff_id, customer_id, order_type, subtotal, tax_amount, total_amount, payment_method, payment_status, status)
    VALUES (p_outlet_id, p_table_id, p_staff_id, p_customer_id, p_order_type, p_subtotal, p_tax, p_total, p_payment_method, 'completed', 'pending')
    RETURNING id INTO v_order_id;

    FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(
        product_id UUID,
        product_name TEXT,
        quantity INT,
        unit_price DECIMAL,
        total_price DECIMAL,
        sale_unit TEXT,
        pieces_per_pack INT
    )
    LOOP
        INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, total_price, sale_unit)
        VALUES (v_order_id, v_item.product_id, v_item.product_name, v_item.quantity, v_item.unit_price, v_item.total_price, v_item.sale_unit);

        v_recipe_found := FALSE;

        FOR v_recipe IN SELECT ingredient_id, quantity FROM recipes WHERE product_id = v_item.product_id
        LOOP
            v_recipe_found := TRUE;

            -- Determine pieces_per_pack: prefer order item value, fallback to DB
            SELECT pieces_per_pack INTO v_stock_pieces_per_pack FROM stock_items WHERE id = v_recipe.ingredient_id;
            v_stock_pieces_per_pack := COALESCE(v_item.pieces_per_pack, v_stock_pieces_per_pack, 1);

            IF v_item.sale_unit = 'pack' THEN
                v_deduction := (v_item.quantity::DECIMAL * v_recipe.quantity::DECIMAL);
            ELSE
                v_deduction := (v_item.quantity::DECIMAL * v_recipe.quantity::DECIMAL) / v_stock_pieces_per_pack::DECIMAL;
            END IF;

            -- Deduct from main stock
            UPDATE stock_items
            SET current_stock = current_stock - v_deduction, updated_at = NOW()
            WHERE id = v_recipe.ingredient_id;

            INSERT INTO inventory_transactions (outlet_id, stock_item_id, type, quantity, order_id, staff_id, notes)
            VALUES (p_outlet_id, v_recipe.ingredient_id, 'sale', -v_deduction, v_order_id, p_staff_id,
                    'POS Sale: ' || v_item.product_name || ' (' || v_item.sale_unit || ')');

            -- FIX 1: Also decrement the matching stock_variant row (by pieces_per_pack)
            -- Only applies when selling a specific pack size (pieces_per_pack is known)
            IF v_item.sale_unit = 'pack' AND v_item.pieces_per_pack IS NOT NULL AND v_item.pieces_per_pack > 1 THEN
                UPDATE stock_variants
                SET current_stock = current_stock - v_item.quantity
                WHERE stock_item_id = v_recipe.ingredient_id
                  AND pieces_per_pack = v_item.pieces_per_pack
                  AND is_active = true;
            END IF;
        END LOOP;

        -- FIX 2: No recipe found → check if product has a direct stock_item_id link
        IF NOT v_recipe_found AND v_item.product_id IS NOT NULL THEN
            SELECT stock_item_id INTO v_direct_stock_item_id
            FROM products WHERE id = v_item.product_id;

            IF v_direct_stock_item_id IS NOT NULL THEN
                UPDATE stock_items
                SET current_stock = current_stock - v_item.quantity, updated_at = NOW()
                WHERE id = v_direct_stock_item_id;

                INSERT INTO inventory_transactions (outlet_id, stock_item_id, type, quantity, order_id, staff_id, notes)
                VALUES (p_outlet_id, v_direct_stock_item_id, 'sale', -v_item.quantity, v_order_id, p_staff_id,
                        'POS Sale (direct): ' || v_item.product_name);
            END IF;
        END IF;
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION create_order_with_inventory(UUID, UUID, UUID, TEXT, DECIMAL, DECIMAL, DECIMAL, TEXT, JSONB, UUID) TO anon, authenticated;
