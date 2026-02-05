-- MERGE Duplicate 'Cigarettes' Categories
-- 1. Identifies the "Master" Cigarettes category (oldest one)
-- 2. Moves all products from other "Cigarettes" categories to the Master
-- 3. Deletes the empty duplicate categories

DO $$
DECLARE
    v_master_id UUID;
BEGIN
    -- 1. Find the Master ID (Order by created_at or id)
    SELECT id INTO v_master_id 
    FROM categories 
    WHERE name ILIKE 'Cigarettes' 
    ORDER BY created_at ASC 
    LIMIT 1;

    RAISE NOTICE 'Master Category ID: %', v_master_id;

    IF v_master_id IS NOT NULL THEN
        -- 2. Move products from duplicates to Master
        UPDATE products 
        SET category_id = v_master_id 
        WHERE category_id IN (
            SELECT id FROM categories 
            WHERE name ILIKE 'Cigarettes' 
            AND id != v_master_id
        );

        -- 3. Delete duplicates
        DELETE FROM categories 
        WHERE name ILIKE 'Cigarettes' 
        AND id != v_master_id;
        
        RAISE NOTICE 'Merged duplicate categories successfully.';
    ELSE
        RAISE NOTICE 'No Cigarettes category found!';
    END IF;
END $$;
