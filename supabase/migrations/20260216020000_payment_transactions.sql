-- Payment transactions table
-- Tracks all payment records for orders including gateway integrations

CREATE TABLE IF NOT EXISTS payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id),
  outlet_id UUID,
  amount DECIMAL(10,2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'INR',
  method VARCHAR(20) NOT NULL,
  status VARCHAR(20) DEFAULT 'pending',
  gateway_ref VARCHAR(255),
  gateway_response JSONB,
  tip_amount DECIMAL(10,2) DEFAULT 0,
  split_details JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID
);

-- Add columns if they don't exist (for pre-existing tables)
ALTER TABLE payment_transactions ADD COLUMN IF NOT EXISTS outlet_id UUID;
ALTER TABLE payment_transactions ADD COLUMN IF NOT EXISTS currency VARCHAR(3) DEFAULT 'INR';
ALTER TABLE payment_transactions ADD COLUMN IF NOT EXISTS gateway_ref VARCHAR(255);
ALTER TABLE payment_transactions ADD COLUMN IF NOT EXISTS gateway_response JSONB;
ALTER TABLE payment_transactions ADD COLUMN IF NOT EXISTS tip_amount DECIMAL(10,2) DEFAULT 0;
ALTER TABLE payment_transactions ADD COLUMN IF NOT EXISTS split_details JSONB;
ALTER TABLE payment_transactions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE payment_transactions ADD COLUMN IF NOT EXISTS created_by UUID;

CREATE INDEX IF NOT EXISTS idx_payment_transactions_order ON payment_transactions(order_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_status ON payment_transactions(status);

-- Only create outlet-dependent indexes if outlet_id exists
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payment_transactions' AND column_name = 'outlet_id') THEN
    CREATE INDEX IF NOT EXISTS idx_payment_transactions_outlet ON payment_transactions(outlet_id);
    CREATE INDEX IF NOT EXISTS idx_payment_transactions_created ON payment_transactions(outlet_id, created_at DESC);
  END IF;
END $$;

-- RLS
ALTER TABLE payment_transactions ENABLE ROW LEVEL SECURITY;

-- Drop and recreate policy to avoid conflicts
DROP POLICY IF EXISTS "Outlet isolation" ON payment_transactions;
CREATE POLICY "Outlet isolation" ON payment_transactions
  FOR ALL USING (outlet_id = current_setting('app.outlet_id')::uuid);

-- Auto-update trigger
CREATE OR REPLACE FUNCTION update_payment_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS payment_transactions_updated_at ON payment_transactions;
CREATE TRIGGER payment_transactions_updated_at
  BEFORE UPDATE ON payment_transactions
  FOR EACH ROW EXECUTE FUNCTION update_payment_updated_at();
