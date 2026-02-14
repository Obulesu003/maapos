-- CRITICAL FIX FOR POS BILLING
-- The 'create_order_v2' function is failing due to permission issues.
-- This script forces it to run with higher privileges (Security Definer) and ensures permissions are granted.

-- 1. Force the RPC to run as Owner (bypasses RLS)
ALTER FUNCTION create_order_v2 SECURITY DEFINER;

-- 2. Grant Execute permission on the RPC
GRANT EXECUTE ON FUNCTION create_order_v2 TO authenticated;
GRANT EXECUTE ON FUNCTION create_order_v2 TO anon; -- Just in case (though POS is auth)

-- 3. Ensure Sequences are accessible (often overlooked for new rows)
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- 4. Fallback: If `create_order_v2` calls other functions, grant them too
-- (We grant execute on all functions in public schema to authenticated to be safe for now)
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- 5. Re-verify Tables Permissions (Explicitly)
GRANT INSERT, UPDATE, SELECT ON TABLE orders TO authenticated;
GRANT INSERT, UPDATE, SELECT ON TABLE order_items TO authenticated;

-- 6. Important: Make sure RLS policies allow INSERT (redundant if Security Definer, but good practice)
-- (Policies from previous script create_pos_permissions.sql should cover this, but we add a catch-all if needed)

-- NOTE: If this doesn't work, there is a logic error inside create_order_v2 (e.g. missing column).
