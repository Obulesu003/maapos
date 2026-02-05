-- FIX: Remove Duplicate Recipes
-- Keeps the one with the latest ID, deletes others

DELETE FROM recipes a USING (
      SELECT MIN(ctid) as ctid, product_id, ingredient_id
      FROM recipes 
      GROUP BY product_id, ingredient_id HAVING COUNT(*) > 1
      ) b
      WHERE a.product_id = b.product_id 
      AND a.ingredient_id = b.ingredient_id 
      AND a.ctid <> b.ctid;

-- Verify
SELECT 
    product_id, 
    ingredient_id, 
    COUNT(*) as duplicate_count
FROM recipes
GROUP BY product_id, ingredient_id
HAVING COUNT(*) > 1;
