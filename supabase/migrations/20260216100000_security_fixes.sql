-- ============================================
-- Security Fixes Migration
-- Addresses: credit limit race condition, RLS hardening
-- ============================================

-- 1. Atomic credit limit check function for khata borrow
-- Prevents TOCTOU race condition by using SELECT FOR UPDATE
CREATE OR REPLACE FUNCTION borrow_with_credit_check(
  p_outlet_id UUID,
  p_customer_id UUID,
  p_order_id UUID,
  p_amount NUMERIC,
  p_recorded_by UUID
) RETURNS TABLE(id UUID, balance_after NUMERIC) AS $$
DECLARE
  v_credit_limit NUMERIC;
  v_credit_enabled BOOLEAN;
  v_outstanding NUMERIC;
  v_balance_after NUMERIC;
  v_entry_id UUID;
BEGIN
  -- Lock the customer row to prevent concurrent borrows
  SELECT credit_limit, credit_enabled
  INTO v_credit_limit, v_credit_enabled
  FROM customers
  WHERE customers.id = p_customer_id
    AND customers.outlet_id = p_outlet_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer not found';
  END IF;

  IF NOT v_credit_enabled THEN
    RAISE EXCEPTION 'Credit is not enabled for this customer';
  END IF;

  -- Calculate outstanding balance atomically
  SELECT COALESCE(SUM(
    CASE WHEN ke.type = 'borrow' THEN ke.amount ELSE -ke.amount END
  ), 0)
  INTO v_outstanding
  FROM khata_entries ke
  WHERE ke.outlet_id = p_outlet_id
    AND ke.customer_id = p_customer_id;

  -- Check credit limit
  IF v_outstanding + p_amount > v_credit_limit THEN
    RAISE EXCEPTION 'Exceeds credit limit. Outstanding: %, Limit: %', v_outstanding, v_credit_limit;
  END IF;

  v_balance_after := ROUND((v_outstanding + p_amount)::numeric, 2);

  -- Insert the borrow entry
  INSERT INTO khata_entries (outlet_id, customer_id, order_id, type, amount, balance_after, recorded_by)
  VALUES (p_outlet_id, p_customer_id, p_order_id, 'borrow', p_amount, v_balance_after, p_recorded_by)
  RETURNING khata_entries.id INTO v_entry_id;

  RETURN QUERY SELECT v_entry_id, v_balance_after;
END;
$$ LANGUAGE plpgsql;

-- 2. Fix overly permissive RLS policies
-- Replace "Public access" policies with proper outlet-scoped policies

-- Shifts: scope to outlet
DROP POLICY IF EXISTS "Public access" ON shifts;
DROP POLICY IF EXISTS "Outlet scoped access" ON shifts;
CREATE POLICY "Outlet scoped access" ON shifts
  FOR ALL
  USING (outlet_id = (current_setting('request.jwt.claims', true)::json->>'outlet_id')::uuid)
  WITH CHECK (outlet_id = (current_setting('request.jwt.claims', true)::json->>'outlet_id')::uuid);

-- Inventory transactions: scope to outlet
DROP POLICY IF EXISTS "Public access" ON inventory_transactions;
DROP POLICY IF EXISTS "Outlet scoped access" ON inventory_transactions;
CREATE POLICY "Outlet scoped access" ON inventory_transactions
  FOR ALL
  USING (outlet_id = (current_setting('request.jwt.claims', true)::json->>'outlet_id')::uuid)
  WITH CHECK (outlet_id = (current_setting('request.jwt.claims', true)::json->>'outlet_id')::uuid);

-- Purchase orders: scope to outlet
DROP POLICY IF EXISTS "Public access" ON purchase_orders;
DROP POLICY IF EXISTS "Outlet scoped access" ON purchase_orders;
CREATE POLICY "Outlet scoped access" ON purchase_orders
  FOR ALL
  USING (outlet_id = (current_setting('request.jwt.claims', true)::json->>'outlet_id')::uuid)
  WITH CHECK (outlet_id = (current_setting('request.jwt.claims', true)::json->>'outlet_id')::uuid);

-- Purchase order items: scope through parent
DROP POLICY IF EXISTS "Public access" ON purchase_order_items;
DROP POLICY IF EXISTS "Outlet scoped access" ON purchase_order_items;
CREATE POLICY "Outlet scoped access" ON purchase_order_items
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM purchase_orders po
      WHERE po.id = purchase_order_items.purchase_order_id
        AND po.outlet_id = (current_setting('request.jwt.claims', true)::json->>'outlet_id')::uuid
    )
  );
