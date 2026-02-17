-- ============================================================================
-- RLS Security Fixes Migration
-- Addresses: outlet-scoped RLS policies, storage policies, RPC hardening
-- ============================================================================

-- Helper: reusable expression for extracting caller's outlet_id from JWT
-- Used inline below as:
--   COALESCE(
--     (auth.jwt()->'app_metadata'->>'outlet_id')::uuid,
--     (auth.jwt()->'user_metadata'->>'outlet_id')::uuid
--   )


-- ── 1. CRITICAL: khata_entries SELECT was USING(true) — scope to outlet ─────

DROP POLICY IF EXISTS khata_entries_select_authenticated ON khata_entries;
DROP POLICY IF EXISTS khata_entries_select_own_outlet ON khata_entries;

CREATE POLICY khata_entries_select_own_outlet ON khata_entries
  FOR SELECT TO authenticated
  USING (
    outlet_id = COALESCE(
      (auth.jwt()->'app_metadata'->>'outlet_id')::uuid,
      (auth.jwt()->'user_metadata'->>'outlet_id')::uuid
    )
  );


-- ── 2. CRITICAL: orders/order_items SELECT was USING(true) open to anon ─────

DROP POLICY IF EXISTS "orders_select_all" ON orders;
DROP POLICY IF EXISTS orders_select_own_outlet ON orders;

CREATE POLICY orders_select_own_outlet ON orders
  FOR SELECT TO authenticated
  USING (
    outlet_id = COALESCE(
      (auth.jwt()->'app_metadata'->>'outlet_id')::uuid,
      (auth.jwt()->'user_metadata'->>'outlet_id')::uuid
    )
  );

DROP POLICY IF EXISTS "order_items_select_all" ON order_items;
DROP POLICY IF EXISTS order_items_select_own_outlet ON order_items;

CREATE POLICY order_items_select_own_outlet ON order_items
  FOR SELECT TO authenticated
  USING (
    order_id IN (
      SELECT id FROM orders WHERE outlet_id = COALESCE(
        (auth.jwt()->'app_metadata'->>'outlet_id')::uuid,
        (auth.jwt()->'user_metadata'->>'outlet_id')::uuid
      )
    )
  );


-- ── 3. CRITICAL: customers table fully open to anon ─────────────────────────

DROP POLICY IF EXISTS "customers_select_all" ON customers;
DROP POLICY IF EXISTS "customers_insert_all" ON customers;
DROP POLICY IF EXISTS "customers_update_all" ON customers;
DROP POLICY IF EXISTS customers_select_own_outlet ON customers;
DROP POLICY IF EXISTS customers_insert_own_outlet ON customers;
DROP POLICY IF EXISTS customers_update_own_outlet ON customers;

CREATE POLICY customers_select_own_outlet ON customers
  FOR SELECT TO authenticated
  USING (
    outlet_id = COALESCE(
      (auth.jwt()->'app_metadata'->>'outlet_id')::uuid,
      (auth.jwt()->'user_metadata'->>'outlet_id')::uuid
    )
  );

CREATE POLICY customers_insert_own_outlet ON customers
  FOR INSERT TO authenticated
  WITH CHECK (
    outlet_id = COALESCE(
      (auth.jwt()->'app_metadata'->>'outlet_id')::uuid,
      (auth.jwt()->'user_metadata'->>'outlet_id')::uuid
    )
  );

CREATE POLICY customers_update_own_outlet ON customers
  FOR UPDATE TO authenticated
  USING (
    outlet_id = COALESCE(
      (auth.jwt()->'app_metadata'->>'outlet_id')::uuid,
      (auth.jwt()->'user_metadata'->>'outlet_id')::uuid
    )
  )
  WITH CHECK (
    outlet_id = COALESCE(
      (auth.jwt()->'app_metadata'->>'outlet_id')::uuid,
      (auth.jwt()->'user_metadata'->>'outlet_id')::uuid
    )
  );


-- ── 4. HIGH: outlets UPDATE allowed any user to modify any outlet ───────────

DROP POLICY IF EXISTS "outlets_update_auth" ON outlets;
DROP POLICY IF EXISTS outlets_update_own ON outlets;

CREATE POLICY outlets_update_own ON outlets
  FOR UPDATE TO authenticated
  USING (
    id = COALESCE(
      (auth.jwt()->'app_metadata'->>'outlet_id')::uuid,
      (auth.jwt()->'user_metadata'->>'outlet_id')::uuid
    )
  )
  WITH CHECK (
    id = COALESCE(
      (auth.jwt()->'app_metadata'->>'outlet_id')::uuid,
      (auth.jwt()->'user_metadata'->>'outlet_id')::uuid
    )
  );


-- ── 5. MEDIUM: order_sequences had no RLS ───────────────────────────────────

ALTER TABLE order_sequences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS order_seq_select_own ON order_sequences;

CREATE POLICY order_seq_select_own ON order_sequences
  FOR SELECT TO authenticated
  USING (
    outlet_id = COALESCE(
      (auth.jwt()->'app_metadata'->>'outlet_id')::uuid,
      (auth.jwt()->'user_metadata'->>'outlet_id')::uuid
    )
  );


-- ── 6. MEDIUM: next_order_number — add search_path + outlet authorization ───

CREATE OR REPLACE FUNCTION next_order_number(p_outlet_id UUID, p_format TEXT DEFAULT '#{SEQ}')
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_global BIGINT;
  v_daily INT;
  v_result TEXT;
  v_today DATE := CURRENT_DATE;
  v_caller_outlet UUID;
BEGIN
  -- Authorization: verify caller owns this outlet
  v_caller_outlet := COALESCE(
    (current_setting('request.jwt.claims', true)::json->'app_metadata'->>'outlet_id')::uuid,
    (current_setting('request.jwt.claims', true)::json->'user_metadata'->>'outlet_id')::uuid
  );
  IF v_caller_outlet IS DISTINCT FROM p_outlet_id THEN
    RAISE EXCEPTION 'Unauthorized: outlet_id mismatch';
  END IF;

  -- Guard against oversized format strings
  IF LENGTH(p_format) > 200 THEN
    RAISE EXCEPTION 'Format string too long (max 200 chars)';
  END IF;

  -- Ensure row exists
  INSERT INTO order_sequences (outlet_id) VALUES (p_outlet_id) ON CONFLICT DO NOTHING;

  -- Lock for atomicity
  PERFORM pg_advisory_xact_lock(hashtext(p_outlet_id::text));

  -- Get and increment
  UPDATE order_sequences
  SET
    global_seq = global_seq + 1,
    daily_seq = CASE WHEN last_reset_date < v_today THEN 1 ELSE daily_seq + 1 END,
    last_reset_date = v_today
  WHERE outlet_id = p_outlet_id
  RETURNING global_seq, daily_seq INTO v_global, v_daily;

  -- Replace template variables
  v_result := p_format;
  v_result := REPLACE(v_result, '{SEQ}', LPAD(v_global::text, 4, '0'));
  v_result := REPLACE(v_result, '{DAILY_SEQ}', LPAD(v_daily::text, 3, '0'));
  v_result := REPLACE(v_result, '{DATE}', TO_CHAR(v_today, 'DDMMYY'));
  v_result := REPLACE(v_result, '{YYYY}', TO_CHAR(v_today, 'YYYY'));
  v_result := REPLACE(v_result, '{MM}', TO_CHAR(v_today, 'MM'));
  v_result := REPLACE(v_result, '{DD}', TO_CHAR(v_today, 'DD'));
  v_result := REPLACE(v_result, '{PREFIX}', COALESCE((SELECT UPPER(SUBSTRING(name, 1, 3)) FROM outlets WHERE id = p_outlet_id), 'ORD'));

  RETURN v_result;
END;
$$;


-- ── 7. MEDIUM: khata_entries INSERT WITH CHECK(true) — scope to outlet ──────

DROP POLICY IF EXISTS "Khata insert only" ON khata_entries;
DROP POLICY IF EXISTS khata_entries_insert_own_outlet ON khata_entries;

CREATE POLICY khata_entries_insert_own_outlet ON khata_entries
  FOR INSERT TO authenticated
  WITH CHECK (
    outlet_id = COALESCE(
      (auth.jwt()->'app_metadata'->>'outlet_id')::uuid,
      (auth.jwt()->'user_metadata'->>'outlet_id')::uuid
    )
  );


-- ── 8. HIGH: Storage policies for outlet-logos bucket ───────────────────────

-- Create bucket if it doesn't exist (idempotent)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'outlet-logos',
  'outlet-logos',
  true,
  2097152,
  ARRAY['image/png', 'image/jpeg']
) ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Upload policy: only to own outlet's folder
DROP POLICY IF EXISTS outlet_logo_upload_own ON storage.objects;

CREATE POLICY outlet_logo_upload_own ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'outlet-logos'
    AND (storage.foldername(name))[1] = COALESCE(
      (auth.jwt()->'app_metadata'->>'outlet_id'),
      (auth.jwt()->'user_metadata'->>'outlet_id')
    )
  );

-- Update policy: only own outlet's files
DROP POLICY IF EXISTS outlet_logo_update_own ON storage.objects;

CREATE POLICY outlet_logo_update_own ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'outlet-logos'
    AND (storage.foldername(name))[1] = COALESCE(
      (auth.jwt()->'app_metadata'->>'outlet_id'),
      (auth.jwt()->'user_metadata'->>'outlet_id')
    )
  );

-- Read policy: public (logos are displayed on receipts)
DROP POLICY IF EXISTS outlet_logo_read_public ON storage.objects;

CREATE POLICY outlet_logo_read_public ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'outlet-logos');
