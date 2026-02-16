-- ============================================================================
-- Security Hardening Migration
-- Addresses: overly permissive RLS, missing CHECK constraints, cross-outlet
-- data access, missing idempotency key column.
-- ============================================================================

-- ── 1. CHECK constraints on payment_transactions ─────────────────────────

ALTER TABLE payment_transactions
  ADD CONSTRAINT chk_payment_amount_positive
    CHECK (amount > 0),
  ADD CONSTRAINT chk_payment_amount_max
    CHECK (amount <= 1000000),
  ADD CONSTRAINT chk_payment_tip_non_negative
    CHECK (tip_amount IS NULL OR tip_amount >= 0),
  ADD CONSTRAINT chk_payment_refund_within_amount
    CHECK (refund_amount IS NULL OR refund_amount <= amount),
  ADD CONSTRAINT chk_payment_status_valid
    CHECK (status IN ('pending', 'authorized', 'captured', 'failed', 'refunded'));


-- ── 2. Idempotency key column + partial unique index ─────────────────────

ALTER TABLE payment_transactions
  ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(64);

-- Unique only where idempotency_key is not null (partial index)
CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_txn_idempotency
  ON payment_transactions (idempotency_key)
  WHERE idempotency_key IS NOT NULL;


-- ── 3. Outlet scoping columns (if missing) ──────────────────────────────

ALTER TABLE payment_transactions
  ADD COLUMN IF NOT EXISTS outlet_id UUID REFERENCES outlets(id),
  ADD COLUMN IF NOT EXISTS created_by UUID;


-- ── 4. RLS: payment_settings ─────────────────────────────────────────────
-- Keep anon SELECT for guest checkout, scope writes to authenticated + outlet

-- Drop overly permissive policies if they exist
DROP POLICY IF EXISTS "Allow all operations on payment_settings" ON payment_settings;
DROP POLICY IF EXISTS "payment_settings_insert" ON payment_settings;
DROP POLICY IF EXISTS "payment_settings_update" ON payment_settings;
DROP POLICY IF EXISTS "payment_settings_select" ON payment_settings;

-- Anon + authenticated can read (guest checkout needs this)
CREATE POLICY "payment_settings_select"
  ON payment_settings FOR SELECT
  USING (true);

-- Only authenticated users can insert, scoped to their outlet
CREATE POLICY "payment_settings_insert"
  ON payment_settings FOR INSERT
  TO authenticated
  WITH CHECK (
    outlet_id = (auth.jwt() -> 'app_metadata' ->> 'outlet_id')::uuid
  );

-- Only authenticated users can update, scoped to their outlet
CREATE POLICY "payment_settings_update"
  ON payment_settings FOR UPDATE
  TO authenticated
  USING (
    outlet_id = (auth.jwt() -> 'app_metadata' ->> 'outlet_id')::uuid
  )
  WITH CHECK (
    outlet_id = (auth.jwt() -> 'app_metadata' ->> 'outlet_id')::uuid
  );


-- ── 5. RLS: audit_logs_v2 ───────────────────────────────────────────────
-- Scope INSERT to outlet_id + actor_id matching JWT claims

DROP POLICY IF EXISTS "Allow all operations on audit_logs_v2" ON audit_logs_v2;
DROP POLICY IF EXISTS "audit_logs_v2_insert" ON audit_logs_v2;
DROP POLICY IF EXISTS "audit_logs_v2_select" ON audit_logs_v2;

-- Authenticated users can read their outlet's logs
CREATE POLICY "audit_logs_v2_select"
  ON audit_logs_v2 FOR SELECT
  TO authenticated
  USING (
    outlet_id = (auth.jwt() -> 'app_metadata' ->> 'outlet_id')::uuid
  );

-- INSERT must match both outlet and actor
CREATE POLICY "audit_logs_v2_insert"
  ON audit_logs_v2 FOR INSERT
  TO authenticated
  WITH CHECK (
    outlet_id = (auth.jwt() -> 'app_metadata' ->> 'outlet_id')::uuid
    AND actor_id = auth.uid()
  );


-- ── 6. RLS: khata_entries ───────────────────────────────────────────────
-- Scope INSERT to outlet_id matching JWT claim

DROP POLICY IF EXISTS "Allow all operations on khata_entries" ON khata_entries;
DROP POLICY IF EXISTS "khata_entries_insert" ON khata_entries;
DROP POLICY IF EXISTS "khata_entries_select" ON khata_entries;

-- Authenticated users can read their outlet's entries
CREATE POLICY "khata_entries_select"
  ON khata_entries FOR SELECT
  TO authenticated
  USING (
    outlet_id = (auth.jwt() -> 'app_metadata' ->> 'outlet_id')::uuid
  );

-- INSERT must match outlet
CREATE POLICY "khata_entries_insert"
  ON khata_entries FOR INSERT
  TO authenticated
  WITH CHECK (
    outlet_id = (auth.jwt() -> 'app_metadata' ->> 'outlet_id')::uuid
  );


-- ── 7. RLS: payment_transactions ────────────────────────────────────────
-- Scope to outlet_id

DROP POLICY IF EXISTS "Allow all operations on payment_transactions" ON payment_transactions;
DROP POLICY IF EXISTS "payment_transactions_select" ON payment_transactions;
DROP POLICY IF EXISTS "payment_transactions_insert" ON payment_transactions;
DROP POLICY IF EXISTS "payment_transactions_update" ON payment_transactions;

CREATE POLICY "payment_transactions_select"
  ON payment_transactions FOR SELECT
  TO authenticated
  USING (
    outlet_id = (auth.jwt() -> 'app_metadata' ->> 'outlet_id')::uuid
  );

CREATE POLICY "payment_transactions_insert"
  ON payment_transactions FOR INSERT
  TO authenticated
  WITH CHECK (
    outlet_id = (auth.jwt() -> 'app_metadata' ->> 'outlet_id')::uuid
  );

-- Service role (webhooks) needs to update without RLS restriction,
-- so we allow updates scoped to outlet OR via service role
CREATE POLICY "payment_transactions_update"
  ON payment_transactions FOR UPDATE
  TO authenticated
  USING (
    outlet_id = (auth.jwt() -> 'app_metadata' ->> 'outlet_id')::uuid
  )
  WITH CHECK (
    outlet_id = (auth.jwt() -> 'app_metadata' ->> 'outlet_id')::uuid
  );


-- ── 8. Enable RLS on tables (idempotent) ────────────────────────────────

ALTER TABLE payment_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs_v2 ENABLE ROW LEVEL SECURITY;
ALTER TABLE khata_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_transactions ENABLE ROW LEVEL SECURITY;
