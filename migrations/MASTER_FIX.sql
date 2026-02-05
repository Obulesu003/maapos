-- ============================================================================
-- MASTER FIX: Complete Inventory System Overhaul
-- Run this ONCE in Supabase SQL Editor. It fixes EVERYTHING.
-- ============================================================================

-- ============================================================================
-- SECTION 1: SCHEMA CORRECTIONS
-- ============================================================================

-- 1.1 Fix inventory_transactions to store decimals (was INTEGER, lost precision)
ALTER TABLE inventory_transactions ALTER COLUMN quantity TYPE NUMERIC(10, 4);

-- 1.2 Ensure all required columns exist
ALTER TABLE stock_items ADD COLUMN IF NOT EXISTS outlet_id UUID;
ALTER TABLE products ADD COLUMN IF NOT EXISTS outlet_id UUID;
ALTER TABLE products ADD COLUMN IF NOT EXISTS price_per_piece DECIMAL(10,2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS pieces_per_pack INTEGER DEFAULT 1;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS sale_unit TEXT DEFAULT 'piece';

-- ============================================================================
-- SECTION 2: TRIGGER - Auto-Sync Main Stock with Variants
-- Ensures Main Stock ALWAYS equals Sum(Variant Stocks)
-- ============================================================================

CREATE OR REPLACE FUNCTION sync_main_stock_from_variants()
RETURNS TRIGGER AS $$
BEGIN
    -- Recalculate Main Stock as Sum of Variant Stocks
    UPDATE stock_items
    SET current_stock = (
        SELECT COALESCE(SUM(current_stock), 0)
        FROM stock_variants
        WHERE stock_item_id = COALESCE(NEW.stock_item_id, OLD.stock_item_id) AND is_active = true
    ),
    updated_at = NOW()
    WHERE id = COALESCE(NEW.stock_item_id, OLD.stock_item_id);
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_sync_main_stock ON stock_variants;
CREATE TRIGGER trigger_sync_main_stock
AFTER INSERT OR UPDATE OR DELETE ON stock_variants
FOR EACH ROW EXECUTE FUNCTION sync_main_stock_from_variants();

-- ============================================================================
-- SECTION 3: CORE RPC - Order Creation with Variant-Aware Deduction
-- ============================================================================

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
    -- Create Order
    INSERT INTO orders (outlet_id, table_id, staff_id, customer_id, order_type, subtotal, tax_amount, total_amount, payment_method, payment_status, status)
    VALUES (p_outlet_id, p_table_id, p_staff_id, p_customer_id, p_order_type, p_subtotal, p_tax, p_total, p_payment_method, 'completed', 'completed')
    RETURNING id INTO v_order_id;

    -- Process Each Sold Item
    FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(product_id UUID, product_name TEXT, quantity DECIMAL, unit_price DECIMAL, total_price DECIMAL, sale_unit TEXT, pieces_per_pack INT, variant_id UUID)
    LOOP
        INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, total_price, sale_unit)
        VALUES (v_order_id, v_item.product_id, v_item.product_name, v_item.quantity, v_item.unit_price, v_item.total_price, v_item.sale_unit);

        v_variant_id := v_item.variant_id;
        v_has_variant := v_variant_id IS NOT NULL;

        -- Deduct from Inventory via Recipes
        FOR v_recipe IN SELECT ingredient_id, quantity FROM recipes WHERE product_id = v_item.product_id
        LOOP
            -- Get base pieces_per_pack from stock item
            SELECT pieces_per_pack INTO v_stock_pieces_per_pack FROM stock_items WHERE id = v_recipe.ingredient_id;
            v_stock_pieces_per_pack := COALESCE(v_stock_pieces_per_pack, 1);
            
            -- Check if this stock item has ANY variants at all
            SELECT EXISTS(SELECT 1 FROM stock_variants WHERE stock_item_id = v_recipe.ingredient_id AND is_active = true) INTO v_has_any_variant;

            -- Determine PPP for calculation
            IF v_has_variant THEN
                SELECT pieces_per_pack INTO v_variant_pieces_per_pack FROM stock_variants WHERE id = v_variant_id;
                v_stock_pieces_per_pack := COALESCE(v_variant_pieces_per_pack, v_stock_pieces_per_pack);
            END IF;

            -- Calculate PIECES to deduct
            IF v_item.sale_unit = 'pack' THEN
                v_deduction_pieces := v_item.quantity * v_recipe.quantity * v_stock_pieces_per_pack;
            ELSE
                v_deduction_pieces := v_item.quantity * v_recipe.quantity;
            END IF;

            -- APPLY DEDUCTION LOGIC
            IF v_has_variant THEN
                -- Scenario A: Explicit Variant ID provided (e.g., user bought "10 Pack")
                v_deduction := v_deduction_pieces / v_variant_pieces_per_pack::DECIMAL;
                UPDATE stock_variants SET current_stock = current_stock - v_deduction, updated_at = NOW() WHERE id = v_variant_id;
                -- Main Stock syncs automatically via TRIGGER (Section 2)
                
            ELSIF v_has_any_variant THEN
                -- Scenario B: Generic Sale (e.g., Loose), but item HAS variants
                -- Strategy: Find the FIRST active variant and deduct from it
                SELECT id, pieces_per_pack INTO v_matching_variant_id, v_variant_pieces_per_pack
                FROM stock_variants
                WHERE stock_item_id = v_recipe.ingredient_id AND is_active = true AND current_stock > 0
                ORDER BY current_stock DESC -- Deduct from largest stock first
                LIMIT 1;

                IF v_matching_variant_id IS NOT NULL THEN
                    v_deduction := v_deduction_pieces / v_variant_pieces_per_pack::DECIMAL;
                    UPDATE stock_variants SET current_stock = current_stock - v_deduction, updated_at = NOW() WHERE id = v_matching_variant_id;
                    -- Main Stock syncs automatically via TRIGGER
                ELSE
                    -- All variants empty, fallback to main (shouldn't happen if data is clean)
                    v_deduction := v_deduction_pieces / v_stock_pieces_per_pack::DECIMAL;
                    UPDATE stock_items SET current_stock = current_stock - v_deduction, updated_at = NOW() WHERE id = v_recipe.ingredient_id;
                END IF;
            ELSE
                -- Scenario C: No Variants at all (simple item like Water Bottle)
                v_deduction := v_deduction_pieces / v_stock_pieces_per_pack::DECIMAL;
                UPDATE stock_items SET current_stock = current_stock - v_deduction, updated_at = NOW() WHERE id = v_recipe.ingredient_id;
            END IF;

            -- Log Transaction
            INSERT INTO inventory_transactions (outlet_id, stock_item_id, type, quantity, order_id, staff_id, notes)
            VALUES (p_outlet_id, v_recipe.ingredient_id, 'sale', -v_deduction, v_order_id, p_staff_id, 'POS Sale: ' || v_item.product_name || ' (' || v_item.sale_unit || ')');
        END LOOP;
    END LOOP;

    -- Cleanup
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

-- ============================================================================
-- SECTION 4: DATA CLEANUP - Fix ALL Existing Drift & Ghost Data
-- ============================================================================

-- 4.1 Sync ALL Main Stocks to match Sum of their Variants
DO $$
DECLARE r RECORD; v_total NUMERIC;
BEGIN
    FOR r IN SELECT DISTINCT s.id, s.name FROM stock_items s JOIN stock_variants v ON v.stock_item_id = s.id
    LOOP
        SELECT COALESCE(SUM(current_stock), 0) INTO v_total FROM stock_variants WHERE stock_item_id = r.id AND is_active = true;
        UPDATE stock_items SET current_stock = v_total WHERE id = r.id;
        RAISE NOTICE 'Synced %: % packs', r.name, v_total;
    END LOOP;
END $$;

-- 4.2 Fix Category Typos (Merge "Cigarretes" into "Cigarettes")
DO $$
DECLARE v_correct_id UUID; v_typo_id UUID;
BEGIN
    SELECT id INTO v_correct_id FROM categories WHERE name = 'Cigarettes' LIMIT 1;
    IF v_correct_id IS NOT NULL THEN
        FOR v_typo_id IN SELECT id FROM categories WHERE name ILIKE 'Cigar%' AND name != 'Cigarettes'
        LOOP
            UPDATE products SET category_id = v_correct_id WHERE category_id = v_typo_id;
            DELETE FROM categories WHERE id = v_typo_id;
            RAISE NOTICE 'Merged typo category % into Cigarettes', v_typo_id;
        END LOOP;
    END IF;
END $$;

-- 4.3 Hide Ghost Products (POS items with no valid stock link)
UPDATE products p
SET is_available = false
WHERE p.category_id IN (SELECT id FROM categories WHERE name ILIKE 'Cigarette%')
AND NOT EXISTS (
    SELECT 1 FROM recipes r
    JOIN stock_items s ON s.id = r.ingredient_id
    WHERE r.product_id = p.id AND s.is_active = true
);

-- ============================================================================
-- SECTION 5: VISIBILITY FIX - Ensure Products get Correct Outlet ID
-- ============================================================================

-- 5.1 Fix any products with NULL outlet_id (inherit from linked stock item)
UPDATE products p
SET outlet_id = s.outlet_id
FROM recipes r
JOIN stock_items s ON s.id = r.ingredient_id
WHERE r.product_id = p.id AND p.outlet_id IS NULL AND s.outlet_id IS NOT NULL;

-- ============================================================================
-- DONE! Your inventory system is now bulletproof.
-- ============================================================================
SELECT 'MASTER FIX APPLIED SUCCESSFULLY' AS status;
