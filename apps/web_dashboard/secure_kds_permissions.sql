
-- KDS Security Hardening Script
-- 1. Sets up RPC for recall (if not run)
-- 2. REVOKES direct table access to prevent hacking
-- 3. GRANTS execute on RPCs

-- A. Define/Refresh Recall RPC
CREATE OR REPLACE FUNCTION recall_kds_order(p_order_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE order_items
  SET kds_status = 'pending', recalled_at = NOW(), completed_at = NULL
  WHERE order_id = p_order_id;
END;
$$ LANGUAGE plpgsql;

-- B. Grant RPC Access
GRANT EXECUTE ON FUNCTION recall_kds_order(UUID) TO anon;
GRANT EXECUTE ON FUNCTION bump_kds_item(UUID, UUID, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION get_kds_stats_history(TIMESTAMPTZ, TIMESTAMPTZ) TO anon;

-- C. REVOKE Dangerous Permissions (The Critical Fix)
-- Block direct DELETE/UPDATE. All changes must go via RPC.
REVOKE DELETE, UPDATE, INSERT ON orders FROM anon;
REVOKE DELETE, UPDATE, INSERT ON order_items FROM anon;

-- Note: We generally leave SELECT open for anon in Supabase if not using detailed RLS, 
-- but ideally SELECT should also be RLS protected.
-- For now, we only block the destructive actions requested by the audit.

-- D. Verify Policies (Ensure at least one policy exists to enable RLS)
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

-- If no policies exist, create a default "Read Only" policy for anon if strictly needed,
-- but typically we want RLS to handle visibility.
-- For this script, we assume RLS policies exist (as per Audit PASS).
