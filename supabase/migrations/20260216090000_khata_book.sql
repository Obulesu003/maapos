-- Khata Book (credit ledger) tables
-- Credit tracking, WhatsApp messaging, and payment reminders

-- 1. Extend customers table with credit fields
ALTER TABLE customers ADD COLUMN IF NOT EXISTS credit_limit DECIMAL(12,2) DEFAULT 0;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS credit_enabled BOOLEAN DEFAULT false;

-- 2. Khata entries — append-only ledger
-- CRITICAL: Only SELECT and INSERT policies — no UPDATE or DELETE allowed
CREATE TABLE IF NOT EXISTS khata_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL REFERENCES outlets(id),
  customer_id UUID NOT NULL REFERENCES customers(id),
  order_id UUID REFERENCES orders(id),
  type VARCHAR(20) NOT NULL CHECK (type IN ('borrow', 'payment', 'adjustment', 'waiver')),
  amount DECIMAL(12,2) NOT NULL,
  balance_after DECIMAL(12,2) NOT NULL,
  payment_method VARCHAR(20),
  notes TEXT,
  recorded_by UUID REFERENCES staff(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS: Immutable — only read and insert, never update or delete
ALTER TABLE khata_entries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Khata read only" ON khata_entries;
CREATE POLICY "Khata read only" ON khata_entries
  FOR SELECT USING (outlet_id = current_setting('app.outlet_id')::uuid);
DROP POLICY IF EXISTS "Khata insert only" ON khata_entries;
CREATE POLICY "Khata insert only" ON khata_entries
  FOR INSERT WITH CHECK (true);
-- No UPDATE or DELETE policies = immutable

CREATE INDEX IF NOT EXISTS idx_khata_outlet_customer ON khata_entries(outlet_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_khata_customer_created ON khata_entries(customer_id, created_at);

-- 3. WhatsApp messages table
CREATE TABLE IF NOT EXISTS whatsapp_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL REFERENCES outlets(id),
  customer_id UUID NOT NULL REFERENCES customers(id),
  phone VARCHAR(20) NOT NULL,
  template_name VARCHAR(50) NOT NULL,
  message_body TEXT,
  status VARCHAR(20) DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'delivered', 'read', 'failed')),
  provider_message_id VARCHAR(100),
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ
);

-- RLS: SELECT + INSERT + UPDATE (status updates need UPDATE)
ALTER TABLE whatsapp_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "WhatsApp read" ON whatsapp_messages;
CREATE POLICY "WhatsApp read" ON whatsapp_messages
  FOR SELECT USING (outlet_id = current_setting('app.outlet_id')::uuid);
DROP POLICY IF EXISTS "WhatsApp insert" ON whatsapp_messages;
CREATE POLICY "WhatsApp insert" ON whatsapp_messages
  FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "WhatsApp update status" ON whatsapp_messages;
CREATE POLICY "WhatsApp update status" ON whatsapp_messages
  FOR UPDATE USING (outlet_id = current_setting('app.outlet_id')::uuid);

CREATE INDEX IF NOT EXISTS idx_whatsapp_outlet_customer ON whatsapp_messages(outlet_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_queued ON whatsapp_messages(status) WHERE status = 'queued';

-- 4. Reminder schedules table
CREATE TABLE IF NOT EXISTS reminder_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL REFERENCES outlets(id),
  days_after_borrow INTEGER NOT NULL,
  template_name VARCHAR(50) NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(outlet_id, days_after_borrow)
);

-- RLS: Full CRUD for same outlet
ALTER TABLE reminder_schedules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Reminder select" ON reminder_schedules;
CREATE POLICY "Reminder select" ON reminder_schedules
  FOR SELECT USING (outlet_id = current_setting('app.outlet_id')::uuid);
DROP POLICY IF EXISTS "Reminder insert" ON reminder_schedules;
CREATE POLICY "Reminder insert" ON reminder_schedules
  FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Reminder update" ON reminder_schedules;
CREATE POLICY "Reminder update" ON reminder_schedules
  FOR UPDATE USING (outlet_id = current_setting('app.outlet_id')::uuid);
DROP POLICY IF EXISTS "Reminder delete" ON reminder_schedules;
CREATE POLICY "Reminder delete" ON reminder_schedules
  FOR DELETE USING (outlet_id = current_setting('app.outlet_id')::uuid);

CREATE INDEX IF NOT EXISTS idx_reminder_outlet ON reminder_schedules(outlet_id);
