-- GLOBAL FIX: Synchronize Main Stock with Variants
-- This ensures that "Main Stock" always equals "Sum of Variant Stocks".
-- Prevents "Ghost Stock" opacity.

DO $$
DECLARE
    r RECORD;
    v_total_stock NUMERIC;
BEGIN
    -- Loop through all stock items that have variants
    FOR r IN 
        SELECT DISTINCT s.id, s.name 
        FROM stock_items s
        JOIN stock_variants v ON v.stock_item_id = s.id
    LOOP
        -- Calculate Total Packs from Variants
        SELECT COALESCE(SUM(current_stock), 0) INTO v_total_stock
        FROM stock_variants
        WHERE stock_item_id = r.id;

        -- Update Main Stock Item to match
        UPDATE stock_items 
        SET current_stock = v_total_stock
        WHERE id = r.id;
        
        RAISE NOTICE 'Synced %: Set to % packs', r.name, v_total_stock;
    END LOOP;
END $$;
