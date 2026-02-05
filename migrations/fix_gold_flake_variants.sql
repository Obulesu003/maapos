-- FIX GOLD FLAKE KINGS (Normalize Variants)
-- The Issue: Mixed variants (9 of 10s, 2 of 20s) caused a weird average of 11.8 pieces/pack.
-- The Fix: Align purely to "10 Packs of 10s".

 DO $$ 
 DECLARE 
     v_item_id UUID; 
 BEGIN 
     -- Get the ID of Gold Flake Kings 
     SELECT id INTO v_item_id FROM stock_items WHERE name ILIKE '%Gold Flake Kings%' LIMIT 1; 
  
     IF v_item_id IS NOT NULL THEN 
         -- 1. Set "10 Pack" variant to match the Main Stock (10) 
         UPDATE stock_variants 
         SET current_stock = 10 
         WHERE stock_item_id = v_item_id 
         AND pieces_per_pack = 10; 
  
         -- 2. Clear out the "20 Pack" variant (Ghost stock) 
         UPDATE stock_variants 
         SET current_stock = 0 
         WHERE stock_item_id = v_item_id 
         AND pieces_per_pack = 20; 
          
         RAISE NOTICE 'Normalized Gold Flake Kings: 10 packs of 10s.'; 
     END IF; 
 END $$; 
  
 -- Verify Result 
 SELECT 
     s.name as product, 
     s.current_stock as main_stock, 
     v.name as variant, 
     v.current_stock as var_stock 
 FROM stock_variants v 
 JOIN stock_items s ON s.id = v.stock_item_id 
 WHERE s.name ILIKE '%Gold Flake Kings%';
