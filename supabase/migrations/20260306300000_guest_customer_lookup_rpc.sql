-- Allow guest (anon) to look up a customer by phone number.
-- Returns only name from the customers table — no sensitive data exposed.
-- SECURITY DEFINER runs as the postgres role, bypassing RLS.

CREATE OR REPLACE FUNCTION lookup_customer_by_phone(p_phone text)
RETURNS TABLE(customer_name text, customer_source text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check customers table first (POS registered customers)
  RETURN QUERY
    SELECT c.name::text, 'customers'::text
    FROM customers c
    WHERE c.phone = p_phone
    LIMIT 1;

  -- If we already returned a row, stop
  IF FOUND THEN
    RETURN;
  END IF;

  -- Fall back to guest_profiles
  RETURN QUERY
    SELECT gp.name::text, 'guest_profiles'::text
    FROM guest_profiles gp
    WHERE gp.phone = p_phone
    LIMIT 1;
END;
$$;

GRANT EXECUTE ON FUNCTION lookup_customer_by_phone(text) TO anon;
GRANT EXECUTE ON FUNCTION lookup_customer_by_phone(text) TO authenticated;
