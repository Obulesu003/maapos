-- CHECK KDS DATA
-- Run this to see what is actually in the database

-- 1. Status Counts
SELECT kds_status, COUNT(*) 
FROM order_items 
GROUP BY kds_status;

-- 2. Check for 'bumped' items specifically (Recall source)
SELECT id, order_id, kds_status, created_at, completed_at 
FROM order_items 
WHERE kds_status = 'bumped' 
LIMIT 5;

-- 3. Check for items with completed_at (Analytics source)
SELECT COUNT(*) as items_with_completed_at
FROM order_items 
WHERE completed_at IS NOT NULL;

-- 4. Check orders with bumped items
SELECT id, status, updated_at 
FROM orders 
WHERE id IN (
    SELECT order_id FROM order_items WHERE kds_status = 'bumped'
)
LIMIT 5;
