-- Immutable audit log table
-- CRITICAL: Only SELECT and INSERT policies — no UPDATE or DELETE allowed

CREATE TABLE IF NOT EXISTS audit_logs_v2 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id UUID,
  action VARCHAR(20) NOT NULL CHECK (action IN (
    'create', 'update', 'delete', 'login', 'logout',
    'void', 'refund', 'discount', 'override'
  )),
  actor_id UUID NOT NULL,
  actor_name VARCHAR(100),
  actor_role VARCHAR(20),
  changes JSONB,
  metadata JSONB,
  ip_address INET,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS: Immutable — only read and insert, never update or delete
ALTER TABLE audit_logs_v2 ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Audit read only" ON audit_logs_v2;
CREATE POLICY "Audit read only" ON audit_logs_v2
  FOR SELECT USING (outlet_id = current_setting('app.outlet_id')::uuid);
DROP POLICY IF EXISTS "Audit insert only" ON audit_logs_v2;
CREATE POLICY "Audit insert only" ON audit_logs_v2
  FOR INSERT WITH CHECK (true);
-- No UPDATE or DELETE policies = immutable

CREATE INDEX IF NOT EXISTS idx_audit_outlet_created ON audit_logs_v2(outlet_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs_v2(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs_v2(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs_v2(outlet_id, action);

-- Feature flags table (per-outlet toggles)
CREATE TABLE IF NOT EXISTS feature_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL,
  flag_key VARCHAR(100) NOT NULL,
  enabled BOOLEAN DEFAULT false,
  config JSONB DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by UUID,
  UNIQUE(outlet_id, flag_key)
);

ALTER TABLE feature_flags ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Outlet isolation" ON feature_flags;
CREATE POLICY "Outlet isolation" ON feature_flags
  FOR ALL USING (outlet_id = current_setting('app.outlet_id')::uuid);

CREATE INDEX IF NOT EXISTS idx_feature_flags_outlet ON feature_flags(outlet_id);
