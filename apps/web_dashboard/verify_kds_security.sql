
-- KDS Security Verification Script
-- AUDIT REPORT: Checks RLS, Policies, and Permissions

DO $$
DECLARE
    v_orders_rls BOOLEAN;
    v_items_rls BOOLEAN;
    v_orders_policies INT;
    v_items_policies INT;
    v_anon_delete BOOLEAN;
BEGIN
    RAISE NOTICE '🔒 STARTED: KDS Security Audit';
    RAISE NOTICE '---------------------------------------------------';

    -- 1. Check Row Level Security (RLS) Enablement
    SELECT relrowsecurity INTO v_orders_rls FROM pg_class WHERE relname = 'orders';
    SELECT relrowsecurity INTO v_items_rls FROM pg_class WHERE relname = 'order_items';

    IF v_orders_rls THEN
        RAISE NOTICE '✅ [PASS] RLS enabled on "orders"';
    ELSE
        RAISE WARNING '❌ [FAIL] RLS NOT enabled on "orders". Data is vulnerable!';
    END IF;

    IF v_items_rls THEN
        RAISE NOTICE '✅ [PASS] RLS enabled on "order_items"';
    ELSE
        RAISE WARNING '❌ [FAIL] RLS NOT enabled on "order_items". Data is vulnerable!';
    END IF;

    -- 2. Check Policy Existence
    SELECT count(*) INTO v_orders_policies FROM pg_policies WHERE tablename = 'orders';
    SELECT count(*) INTO v_items_policies FROM pg_policies WHERE tablename = 'order_items';

    IF v_orders_policies > 0 THEN
        RAISE NOTICE '✅ [PASS] Found % policies on "orders"', v_orders_policies;
    ELSE
        RAISE WARNING '⚠️ [WARN] No policies on "orders". Table might be locked or open.';
    END IF;

    -- 3. Check for Dangerous "anon" Permissions
    -- Does "anon" role have DELETE privilege?
    SELECT EXISTS (
        SELECT 1 FROM information_schema.role_table_grants 
        WHERE grantee = 'anon' AND table_name = 'orders' AND privilege_type = 'DELETE'
    ) INTO v_anon_delete;

    IF v_anon_delete THEN
        RAISE WARNING '❌ [CRITICAL] "anon" role can DELETE orders! Revoke immediately.';
    ELSE
        RAISE NOTICE '✅ [PASS] "anon" role cannot DELETE orders.';
    END IF;

    RAISE NOTICE '---------------------------------------------------';
    RAISE NOTICE '📝 Audit Complete. Review warnings above.';
END $$;
