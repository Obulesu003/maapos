
-- KDS Security Audit (Result Table Version)
-- Run this to get a clear Pass/Fail report

WITH security_checks AS (
    SELECT 
        'Orders RLS Enabled' as check_name, 
        CASE WHEN relrowsecurity THEN 'PASS' ELSE 'FAIL' END as status,
        CASE WHEN relrowsecurity THEN 'Safe' ELSE 'Vulnerable: Enable RLS on orders table' END as message
    FROM pg_class WHERE relname = 'orders'
    
    UNION ALL
    
    SELECT 
        'Order Items RLS Enabled', 
        CASE WHEN relrowsecurity THEN 'PASS' ELSE 'FAIL' END,
        CASE WHEN relrowsecurity THEN 'Safe' ELSE 'Vulnerable: Enable RLS on order_items table' END
    FROM pg_class WHERE relname = 'order_items'

    UNION ALL

    SELECT 
        'Anonymous Delete Blocked',
        CASE WHEN EXISTS (
            SELECT 1 FROM information_schema.role_table_grants 
            WHERE grantee = 'anon' AND table_name = 'orders' AND privilege_type = 'DELETE'
        ) THEN 'FAIL' ELSE 'PASS' END,
        CASE WHEN EXISTS (
            SELECT 1 FROM information_schema.role_table_grants 
            WHERE grantee = 'anon' AND table_name = 'orders' AND privilege_type = 'DELETE'
        ) THEN 'Critical: Anon can delete orders!' ELSE 'Safe' END
)
SELECT * FROM security_checks;
