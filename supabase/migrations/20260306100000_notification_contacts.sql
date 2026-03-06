-- notification_contacts: store multiple WhatsApp numbers to notify on guest orders
CREATE TABLE IF NOT EXISTS notification_contacts (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id  UUID        NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  name       TEXT        NOT NULL,
  phone      TEXT        NOT NULL CHECK (phone ~ '^\d{10,15}$'),
  is_active  BOOLEAN     NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for fast active-contact lookups by outlet
CREATE INDEX IF NOT EXISTS idx_notification_contacts_outlet_active
  ON notification_contacts(outlet_id, is_active);

-- RLS
ALTER TABLE notification_contacts ENABLE ROW LEVEL SECURITY;

-- Anon (guest cart page): read active contacts only
CREATE POLICY "anon_read_active_contacts"
  ON notification_contacts FOR SELECT
  TO anon
  USING (is_active = true);

-- Authenticated (admin): full CRUD
CREATE POLICY "auth_full_access_contacts"
  ON notification_contacts FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);
