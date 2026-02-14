-- DEBUG KDS DATA & POLICIES

-- 1. Check Policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check 
FROM pg_policies 
WHERE tablename IN ('orders', 'order_items');

-- 2. Check Item Statuses (Detailed)
SELECT id, kds_status, kitchen_station, created_at, completed_at 
FROM order_items 
ORDER BY created_at DESC 
LIMIT 10;

-- 3. Check Orders with bumped items
SELECT o.id, o.order_number, i.kds_status
FROM orders o
JOIN order_items i ON o.id = i.order_id
WHERE i.kds_status = 'bumped';
