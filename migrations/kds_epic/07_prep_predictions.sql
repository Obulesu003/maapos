-- Migration: Prep Time Predictions (Issue #47 Stream A)
-- Description: Add prep time history tracking and prediction system

-- Create prep_time_history table
CREATE TABLE IF NOT EXISTS prep_time_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  station_id UUID REFERENCES kitchen_stations(id) ON DELETE SET NULL,
  prep_seconds INTEGER NOT NULL,
  quantity INTEGER DEFAULT 1,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_prep_time_product ON prep_time_history(product_id);
CREATE INDEX IF NOT EXISTS idx_prep_time_station ON prep_time_history(station_id);
CREATE INDEX IF NOT EXISTS idx_prep_time_created_at ON prep_time_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_prep_time_outlet ON prep_time_history(outlet_id);

-- Enable RLS
ALTER TABLE prep_time_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "prep_time_history_select_policy" ON prep_time_history;
CREATE POLICY "prep_time_history_select_policy" ON prep_time_history
  FOR SELECT
  USING (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "prep_time_history_insert_policy" ON prep_time_history;
CREATE POLICY "prep_time_history_insert_policy" ON prep_time_history
  FOR INSERT
  WITH CHECK (
    outlet_id IN (
      SELECT outlet_id FROM staff WHERE id = auth.uid()
    )
  );

-- Function to record prep time when item is completed
CREATE OR REPLACE FUNCTION record_prep_time()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_outlet_id UUID;
BEGIN
  -- Only record when status changes to 'ready'
  IF NEW.kds_status = 'ready' AND (OLD.kds_status IS NULL OR OLD.kds_status != 'ready') THEN
    -- Get outlet_id from order
    SELECT outlet_id INTO v_outlet_id
    FROM orders
    WHERE id = NEW.order_id;

    -- Record prep time
    INSERT INTO prep_time_history (
      product_id,
      station_id,
      prep_seconds,
      quantity,
      outlet_id
    )
    VALUES (
      NEW.product_id,
      NEW.station_id,
      EXTRACT(EPOCH FROM (NEW.completed_at - NEW.created_at))::INTEGER,
      NEW.quantity,
      v_outlet_id
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger to auto-record prep times
DROP TRIGGER IF EXISTS trigger_record_prep_time ON order_items;
CREATE TRIGGER trigger_record_prep_time
  AFTER UPDATE ON order_items
  FOR EACH ROW
  EXECUTE FUNCTION record_prep_time();

-- RPC: Get prep time estimate
CREATE OR REPLACE FUNCTION get_prep_time_estimate(
  p_product_id UUID,
  p_station_id UUID DEFAULT NULL,
  p_quantity INTEGER DEFAULT 1
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_avg_seconds NUMERIC;
  v_sample_count INTEGER;
  v_confidence TEXT;
  v_estimated_seconds INTEGER;
  v_result JSONB;
BEGIN
  -- Get average prep time from last 30 days or 50 samples (whichever comes first)
  SELECT
    AVG(prep_seconds / quantity) * p_quantity,
    COUNT(*)
  INTO v_avg_seconds, v_sample_count
  FROM (
    SELECT prep_seconds, quantity
    FROM prep_time_history
    WHERE product_id = p_product_id
      AND (p_station_id IS NULL OR station_id = p_station_id)
      AND created_at > NOW() - INTERVAL '30 days'
    ORDER BY created_at DESC
    LIMIT 50
  ) recent_history;

  -- Round to nearest integer
  v_estimated_seconds := ROUND(COALESCE(v_avg_seconds, 0))::INTEGER;

  -- Determine confidence level based on sample count
  IF v_sample_count >= 10 THEN
    v_confidence := 'high';
  ELSIF v_sample_count >= 5 THEN
    v_confidence := 'medium';
  ELSIF v_sample_count >= 3 THEN
    v_confidence := 'low';
  ELSE
    v_confidence := 'none';
    -- Use default estimate if no history (5 minutes per item)
    IF v_estimated_seconds = 0 THEN
      v_estimated_seconds := 300 * p_quantity;
    END IF;
  END IF;

  -- Build result
  v_result := jsonb_build_object(
    'estimatedSeconds', v_estimated_seconds,
    'confidence', v_confidence,
    'sampleCount', COALESCE(v_sample_count, 0)
  );

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- RPC: Get prep time trends
CREATE OR REPLACE FUNCTION get_prep_time_trends(
  p_product_id UUID,
  p_days INTEGER DEFAULT 7
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
BEGIN
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'date', day_date,
      'avgSeconds', ROUND(avg_seconds, 0),
      'count', prep_count
    )
    ORDER BY day_date
  ), '[]'::jsonb)
  INTO v_result
  FROM (
    SELECT
      DATE(created_at) AS day_date,
      AVG(prep_seconds / quantity) AS avg_seconds,
      COUNT(*) AS prep_count
    FROM prep_time_history
    WHERE product_id = p_product_id
      AND created_at > NOW() - (p_days || ' days')::INTERVAL
    GROUP BY day_date
  ) daily_trends;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Prep time predictions migration completed successfully';
END $$;

/*
-- ROLLBACK (uncomment to rollback)
-- DROP FUNCTION IF EXISTS get_prep_time_trends(UUID, INTEGER);
-- DROP FUNCTION IF EXISTS get_prep_time_estimate(UUID, UUID, INTEGER);
-- DROP TRIGGER IF EXISTS trigger_record_prep_time ON order_items;
-- DROP FUNCTION IF EXISTS record_prep_time();
-- DROP TABLE IF EXISTS prep_time_history CASCADE;
*/
