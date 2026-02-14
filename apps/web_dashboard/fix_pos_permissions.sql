-- FIX POS PERMISSIONS
-- The KDS Security Hardening (Step 5459) enabled RLS on 'orders' but may have blocked POS users.
-- This script explicitly allows Authenticated users (POS Staff) to create and update orders.

-- 1. Orders Policies
CREATE POLICY "Enable insert for authenticated users" 
ON "public"."orders"
AS PERMISSIVE FOR INSERT 
TO authenticated 
WITH CHECK (true);

CREATE POLICY "Enable update for authenticated users" 
ON "public"."orders"
AS PERMISSIVE FOR UPDATE
TO authenticated 
USING (true)
WITH CHECK (true);

CREATE POLICY "Enable select for authenticated users" 
ON "public"."orders"
AS PERMISSIVE FOR SELECT
TO authenticated 
USING (true);

-- 2. Order Items Policies
CREATE POLICY "Enable insert for authenticated users" 
ON "public"."order_items"
AS PERMISSIVE FOR INSERT 
TO authenticated 
WITH CHECK (true);

CREATE POLICY "Enable update for authenticated users" 
ON "public"."order_items"
AS PERMISSIVE FOR UPDATE
TO authenticated 
USING (true)
WITH CHECK (true);

CREATE POLICY "Enable select for authenticated users" 
ON "public"."order_items"
AS PERMISSIVE FOR SELECT
TO authenticated 
USING (true);

-- 3. Ensure RLS is enabled (just in case)
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

-- 4. Verify DELETE is still blocked for Anon (Security Goal maintained)
-- We do NOT grant DELETE to authenticated here unless needed. POS usually voids (updates status) rather than deletes.
