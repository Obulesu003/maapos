-- FIX TYPO CATEGORIES (The "Split Universe" Problem)
-- Problem: POS shows "Cigarretes" (Typo), but System imports to "Cigarettes" (Correct).
-- Result: Items go to the Correct folder, but POS only shows the Typo folder.

-- Solution: Merge EVERYTHING into the Correct Category ("Cigarettes").

DO $$
DECLARE
    v_correct_cat_id UUID;
BEGIN
    -- 1. Ensure the CORRECT category exists
    SELECT id INTO v_correct_cat_id FROM categories WHERE name = 'Cigarettes';
    
    IF v_correct_cat_id IS NULL THEN
        -- Removed 'type' column as it does not exist in DB
        INSERT INTO categories (name, sort_order) 
        VALUES ('Cigarettes', 20) 
        RETURNING id INTO v_correct_cat_id;
    END IF;

    RAISE NOTICE 'Target Category: Cigarettes (%)', v_correct_cat_id;

    -- 2. Move items from Typo/Duplicate categories
    UPDATE products 
    SET category_id = v_correct_cat_id 
    WHERE category_id IN (
        SELECT id FROM categories 
        WHERE (name ILIKE 'Cigar%' OR name ILIKE 'Ciger%' OR name ILIKE 'Tob%')
        AND id != v_correct_cat_id
    );

    -- 3. (Skipped 'type' update)

    -- 4. Delete the Typo Categories (Now empty)
    DELETE FROM categories 
    WHERE (name ILIKE 'Cigar%' OR name ILIKE 'Ciger%' OR name ILIKE 'Tob%')
    AND id != v_correct_cat_id;

    -- 5. Force Visibility for everything in correct category
    UPDATE products 
    SET 
        is_available = true, 
        kitchen_station = NULL,
        outlet_id = '11111111-1111-1111-1111-111111111111'
    WHERE category_id = v_correct_cat_id;

END $$;
