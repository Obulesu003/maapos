-- FINAL CIGARETTE FIX
-- 1. Merge Categories
-- 2. Force Availability
-- 3. Clear Station Filters
-- 4. Fix Outlet ID

DO $$
DECLARE
    v_master_cat_id UUID;
    v_outlet_id UUID := '11111111-1111-1111-1111-111111111111';
BEGIN
    -- 1. Identify Master Category (use the one Marlboro Red is in: 72f51906-bff2-4b2a-93ea-7d54b1ff2f9d)
    -- Or find by name if that ID doesn't exist
    SELECT id INTO v_master_cat_id FROM categories WHERE id = '72f51906-bff2-4b2a-93ea-7d54b1ff2f9d';
    
    IF v_master_cat_id IS NULL THEN
        SELECT id INTO v_master_cat_id FROM categories WHERE name ILIKE 'Cigarettes' LIMIT 1;
    END IF;

    RAISE NOTICE 'Master Category: %', v_master_cat_id;

    -- 2. Move all "Cigarette" products to Master Category
    UPDATE products 
    SET category_id = v_master_cat_id 
    WHERE category_id IN (
        SELECT id FROM categories WHERE name ILIKE '%Cigarette%' OR name ILIKE '%Tobacco%'
    );

    -- 3. Delete empty duplicate categories (except Master)
    DELETE FROM categories 
    WHERE (name ILIKE '%Cigarette%' OR name ILIKE '%Tobacco%')
    AND id != v_master_cat_id;

    -- 4. Universal Fix for ALL items in this category
    UPDATE products 
    SET 
        is_available = true,              -- Force Visible
        kitchen_station = NULL,           -- Show in All Views
        outlet_id = v_outlet_id           -- Assign to Main Shop
    WHERE category_id = v_master_cat_id;

END $$;

-- Verify Results
SELECT id, name, is_available, category_id, outlet_id, kitchen_station 
FROM products 
WHERE category_id = '72f51906-bff2-4b2a-93ea-7d54b1ff2f9d';
