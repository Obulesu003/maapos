-- ============================================================
-- Migration: Branding, Order Sequences & Khata Realtime
-- Created: 2026-02-17
-- Description:
--   1. Add branding columns to outlets (fssai, logo, order format, social, hours)
--   2. Create order_sequences table for atomic order numbering
--   3. Create next_order_number RPC (SECURITY DEFINER)
--   4. Add khata_entries RLS SELECT policy + realtime publication
-- ============================================================

-- ============================================================
-- 1. Outlets table extensions
-- ============================================================
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS fssai_number VARCHAR(20);
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS order_format VARCHAR(100) DEFAULT '#{SEQ}';
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}';
ALTER TABLE outlets ADD COLUMN IF NOT EXISTS operating_hours JSONB DEFAULT '{}';

-- ============================================================
-- 2. Order sequences table
-- ============================================================
CREATE TABLE IF NOT EXISTS order_sequences (
  outlet_id UUID PRIMARY KEY REFERENCES outlets(id) ON DELETE CASCADE,
  global_seq BIGINT DEFAULT 0,
  daily_seq INT DEFAULT 0,
  last_reset_date DATE DEFAULT CURRENT_DATE
);

-- Seed for existing outlets
INSERT INTO order_sequences (outlet_id)
SELECT id FROM outlets
ON CONFLICT DO NOTHING;

-- ============================================================
-- 3. next_order_number RPC (SECURITY DEFINER)
-- ============================================================
CREATE OR REPLACE FUNCTION next_order_number(p_outlet_id UUID, p_format TEXT DEFAULT '#{SEQ}')
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_global BIGINT;
  v_daily INT;
  v_result TEXT;
  v_today DATE := CURRENT_DATE;
BEGIN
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

-- ============================================================
-- 4. Khata entries realtime
-- ============================================================

-- RLS SELECT policy for realtime subscriptions
-- The anon key client needs to read khata_entries for realtime to work
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'khata_entries' AND policyname = 'khata_entries_select_authenticated'
  ) THEN
    CREATE POLICY khata_entries_select_authenticated ON khata_entries
      FOR SELECT TO authenticated
      USING (true);
  END IF;
END $$;

-- Add to realtime publication (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'khata_entries'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE khata_entries;
  END IF;
END $$;
