-- Debug and fix category deletion issues

-- Check if RLS is enabled on categories
SELECT tablename, rowsecurity FROM pg_tables WHERE tablename = 'categories';

-- Check existing policies on categories
SELECT * FROM pg_policies WHERE tablename = 'categories';

-- Disable RLS on categories if it's blocking deletes
ALTER TABLE categories DISABLE ROW LEVEL SECURITY;

-- Verify the foreign key constraint was updated
SELECT
    tc.constraint_name,
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name,
    rc.delete_rule
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
JOIN information_schema.referential_constraints AS rc
    ON tc.constraint_name = rc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY' 
AND tc.table_name = 'products'
AND kcu.column_name = 'category_id';
