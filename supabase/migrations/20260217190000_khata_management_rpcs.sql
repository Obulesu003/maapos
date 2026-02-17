-- Khata Management RPCs for dashboard analytics
-- Aging analysis, paginated ledger, and top borrowers

-- 1. get_khata_aging: Returns aging buckets for outstanding balances
CREATE OR REPLACE FUNCTION get_khata_aging(p_outlet_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result JSONB;
BEGIN
  WITH customer_outstanding AS (
    -- Calculate outstanding per customer
    SELECT
      ke.customer_id,
      SUM(CASE WHEN ke.type = 'borrow' THEN ke.amount ELSE 0 END)
        - SUM(CASE WHEN ke.type IN ('payment', 'waiver') THEN ke.amount ELSE 0 END) AS outstanding,
      MIN(CASE WHEN ke.type = 'borrow' THEN ke.created_at END) AS oldest_unpaid_date
    FROM khata_entries ke
    WHERE ke.outlet_id = p_outlet_id
    GROUP BY ke.customer_id
    HAVING SUM(CASE WHEN ke.type = 'borrow' THEN ke.amount ELSE 0 END)
         - SUM(CASE WHEN ke.type IN ('payment', 'waiver') THEN ke.amount ELSE 0 END) > 0
  ),
  bucketed AS (
    SELECT
      CASE
        WHEN EXTRACT(DAY FROM NOW() - oldest_unpaid_date) <= 7 THEN '0-7 days'
        WHEN EXTRACT(DAY FROM NOW() - oldest_unpaid_date) <= 30 THEN '7-30 days'
        WHEN EXTRACT(DAY FROM NOW() - oldest_unpaid_date) <= 60 THEN '30-60 days'
        ELSE '60+ days'
      END AS bucket_label,
      CASE
        WHEN EXTRACT(DAY FROM NOW() - oldest_unpaid_date) <= 7 THEN 1
        WHEN EXTRACT(DAY FROM NOW() - oldest_unpaid_date) <= 30 THEN 2
        WHEN EXTRACT(DAY FROM NOW() - oldest_unpaid_date) <= 60 THEN 3
        ELSE 4
      END AS bucket_order,
      outstanding,
      customer_id
    FROM customer_outstanding
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'label', bucket_label,
      'customer_count', customer_count,
      'total_amount', total_amount
    ) ORDER BY bucket_order
  ), '[]'::jsonb)
  INTO result
  FROM (
    SELECT
      bucket_label,
      bucket_order,
      COUNT(*)::INT AS customer_count,
      SUM(outstanding)::NUMERIC(12,2) AS total_amount
    FROM bucketed
    GROUP BY bucket_label, bucket_order
  ) agg;

  RETURN result;
END;
$$;

-- 2. get_khata_ledger_paginated: Paginated ledger with filters
CREATE OR REPLACE FUNCTION get_khata_ledger_paginated(
  p_outlet_id UUID,
  p_customer_id UUID DEFAULT NULL,
  p_type TEXT DEFAULT NULL,
  p_date_from DATE DEFAULT NULL,
  p_date_to DATE DEFAULT NULL,
  p_offset INT DEFAULT 0,
  p_limit INT DEFAULT 20
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result JSONB;
  v_limit INT;
  v_offset INT;
  v_total INT;
  v_entries JSONB;
BEGIN
  -- Clamp limit to 1-100
  v_limit := GREATEST(1, LEAST(p_limit, 100));
  v_offset := GREATEST(0, p_offset);

  -- Get total count
  SELECT COUNT(*)::INT INTO v_total
  FROM khata_entries ke
  WHERE ke.outlet_id = p_outlet_id
    AND (p_customer_id IS NULL OR ke.customer_id = p_customer_id)
    AND (p_type IS NULL OR ke.type = p_type)
    AND (p_date_from IS NULL OR ke.created_at >= p_date_from::TIMESTAMPTZ)
    AND (p_date_to IS NULL OR ke.created_at < (p_date_to + INTERVAL '1 day')::TIMESTAMPTZ);

  -- Get entries
  SELECT COALESCE(jsonb_agg(row_data ORDER BY created_at DESC), '[]'::jsonb)
  INTO v_entries
  FROM (
    SELECT jsonb_build_object(
      'id', ke.id,
      'customer_id', ke.customer_id,
      'customer_name', c.name,
      'type', ke.type,
      'amount', ke.amount,
      'balance_after', ke.balance_after,
      'payment_method', ke.payment_method,
      'notes', ke.notes,
      'created_at', ke.created_at
    ) AS row_data,
    ke.created_at
    FROM khata_entries ke
    JOIN customers c ON c.id = ke.customer_id
    WHERE ke.outlet_id = p_outlet_id
      AND (p_customer_id IS NULL OR ke.customer_id = p_customer_id)
      AND (p_type IS NULL OR ke.type = p_type)
      AND (p_date_from IS NULL OR ke.created_at >= p_date_from::TIMESTAMPTZ)
      AND (p_date_to IS NULL OR ke.created_at < (p_date_to + INTERVAL '1 day')::TIMESTAMPTZ)
    ORDER BY ke.created_at DESC
    LIMIT v_limit
    OFFSET v_offset
  ) sub;

  result := jsonb_build_object(
    'entries', v_entries,
    'total_count', v_total
  );

  RETURN result;
END;
$$;

-- 3. get_khata_top_borrowers: Top N customers by outstanding balance
CREATE OR REPLACE FUNCTION get_khata_top_borrowers(
  p_outlet_id UUID,
  p_limit INT DEFAULT 5
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result JSONB;
  v_limit INT;
BEGIN
  -- Clamp limit to 1-50
  v_limit := GREATEST(1, LEAST(p_limit, 50));

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'customer_id', customer_id,
      'customer_name', customer_name,
      'phone', phone,
      'outstanding_amount', outstanding
    ) ORDER BY outstanding DESC
  ), '[]'::jsonb)
  INTO result
  FROM (
    SELECT
      ke.customer_id,
      c.name AS customer_name,
      c.phone,
      (SUM(CASE WHEN ke.type = 'borrow' THEN ke.amount ELSE 0 END)
       - SUM(CASE WHEN ke.type IN ('payment', 'waiver') THEN ke.amount ELSE 0 END))::NUMERIC(12,2) AS outstanding
    FROM khata_entries ke
    JOIN customers c ON c.id = ke.customer_id
    WHERE ke.outlet_id = p_outlet_id
    GROUP BY ke.customer_id, c.name, c.phone
    HAVING SUM(CASE WHEN ke.type = 'borrow' THEN ke.amount ELSE 0 END)
         - SUM(CASE WHEN ke.type IN ('payment', 'waiver') THEN ke.amount ELSE 0 END) > 0
    ORDER BY outstanding DESC
    LIMIT v_limit
  ) top;

  RETURN result;
END;
$$;
