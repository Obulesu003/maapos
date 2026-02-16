-- Audit Logs Table for Enterprise Compliance
-- Every mutation (order creation, payment, staff changes, settings updates) is logged immutably.

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  event_type TEXT NOT NULL,     -- ORDER_CREATED, PAYMENT_PROCESSED, STAFF_LOGIN, SETTINGS_CHANGED, etc.
  entity_type TEXT NOT NULL,    -- order, payment, product, staff, customer, settings
  entity_id TEXT,               -- ID of the affected entity
  actor_id TEXT,                -- staff/user who performed the action
  actor_name TEXT,              -- human-readable name
  actor_role TEXT,              -- admin, manager, cashier, kitchen
  action TEXT NOT NULL,         -- create, update, delete, login, logout, refund, void, etc.
  changes JSONB DEFAULT '{}',  -- {field: {old: x, new: y}} for updates
  metadata JSONB DEFAULT '{}', -- extra context (IP, device, user_agent, etc.)
  outlet_id UUID,              -- for multi-outlet filtering
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Immutability: Prevent updates and deletes on audit_logs
CREATE OR REPLACE FUNCTION prevent_audit_modification()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Audit logs are immutable and cannot be modified or deleted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_logs_immutable_update
  BEFORE UPDATE ON audit_logs FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_modification();

CREATE TRIGGER audit_logs_immutable_delete
  BEFORE DELETE ON audit_logs FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_modification();

-- Indexes for common queries
CREATE INDEX idx_audit_event_type ON audit_logs(event_type);
CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_actor ON audit_logs(actor_id);
CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_outlet ON audit_logs(outlet_id);
CREATE INDEX idx_audit_action ON audit_logs(action);

-- Row Level Security
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read audit logs
CREATE POLICY "Authenticated users can read audit logs"
  ON audit_logs FOR SELECT TO authenticated USING (true);

-- Authenticated users can insert audit logs (service writes)
CREATE POLICY "Service role can insert audit logs"
  ON audit_logs FOR INSERT TO authenticated WITH CHECK (true);
