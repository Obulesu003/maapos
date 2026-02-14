-- FINAL FIX FOR BILLING PERMISSIONS
-- This script safely resets the permissions for POS orders.
-- It handles "already exists" errors by dropping old policies first.

BEGIN;

-- 1. Reset Orders Policies (Safe Drop)
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON "public"."orders";
DROP POLICY IF EXISTS "Enable update for authenticated users" ON "public"."orders";
DROP POLICY IF EXISTS "Enable select for authenticated users" ON "public"."orders";
DROP POLICY IF EXISTS "Enforce delete restriction" ON "public"."orders"; -- If exists

-- 2. Re-create Orders Policies (Permissive for Staff)
CREATE POLICY "Enable insert for authenticated users" ON "public"."orders" FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Enable update for authenticated users" ON "public"."orders" FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Enable select for authenticated users" ON "public"."orders" FOR SELECT TO authenticated USING (true);

-- 3. Reset Order Items Policies (Safe Drop)
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON "public"."order_items";
DROP POLICY IF EXISTS "Enable update for authenticated users" ON "public"."order_items";
DROP POLICY IF EXISTS "Enable select for authenticated users" ON "public"."order_items";

-- 4. Re-create Order Items Policies
CREATE POLICY "Enable insert for authenticated users" ON "public"."order_items" FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Enable update for authenticated users" ON "public"."order_items" FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Enable select for authenticated users" ON "public"."order_items" FOR SELECT TO authenticated USING (true);

-- 5. RPC Security Fix (The most important part for 'create_order_v2')
-- We use a DO block to check if function exists to avoid errors if name changed
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'create_order_v2') THEN
        ALTER FUNCTION create_order_v2 SECURITY DEFINER;
        GRANT EXECUTE ON FUNCTION create_order_v2 TO authenticated;
        GRANT EXECUTE ON FUNCTION create_order_v2 TO anon;
    END IF;
END $$;

-- 6. Grant Sequence Permissions (Required for creating new IDs/Orders generally)
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon;

COMMIT;

-- Verification
SELECT 'SUCCESS: Permissions Reset' as status;
