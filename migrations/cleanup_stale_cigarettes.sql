-- CLEANUP GHOST CIGARETTES (Fixed Column Name)
-- Logic: If a product is in "Cigarettes" category,
-- BUT has no Recipe linked to a valid Stock Item,
-- HIDE IT.

DO $$
BEGIN
    -- Update is_available = false for products that are ORPHANS
    UPDATE products 
    SET is_available = false 
    WHERE category_id = (SELECT id FROM categories WHERE name = 'Cigarettes' LIMIT 1)
    AND id NOT IN (
        -- Get IDs of products that HAVE a valid recipe linked to actual stock
        SELECT r.product_id 
        FROM recipes r
        JOIN stock_items s ON s.id = r.ingredient_id
        WHERE s.is_active = true -- FIXED: Use is_active instead of is_archived
    );

    RAISE NOTICE 'Hidden orphan cigarette products that represent deleted stock.';
END $$;

-- Verify what is left visible
SELECT id, name, is_available 
FROM products 
WHERE category_id = (SELECT id FROM categories WHERE name = 'Cigarettes' LIMIT 1)
AND is_available = true;
