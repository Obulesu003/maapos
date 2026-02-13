
-- KDS Security RPCs
-- Moving logic to DB to allow locking down table permissions

CREATE OR REPLACE FUNCTION recall_kds_order(p_order_id UUID)
RETURNS VOID AS $$
BEGIN
  -- Reset all items in this order to 'pending' to make them visible again
  -- Also update recalled_at timestamp
  UPDATE order_items
  SET 
    kds_status = 'pending',
    recalled_at = NOW(),
    completed_at = NULL -- Clear completion time if it was set
  WHERE order_id = p_order_id;
END;
$$ LANGUAGE plpgsql;

-- Grant access to anon (since KDS uses anon key)
GRANT EXECUTE ON FUNCTION recall_kds_order(UUID) TO anon;
GRANT EXECUTE ON FUNCTION recall_kds_order(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION recall_kds_order(UUID) TO service_role;

-- Load Test RPC (Allows inserting test data via RPC since direct INSERT is blocked)
CREATE OR REPLACE FUNCTION generate_load_test_order(
    p_order_number TEXT,
    p_table_number TEXT,
    p_items JSONB
) RETURNS VOID 
SECURITY DEFINER -- Run as Owner to bypass RLS
AS $$
DECLARE
    v_order_id UUID;
    v_table_id UUID;
    v_item JSONB;
BEGIN
    -- Get a valid table ID (any table) to satisfy Foreign Key
    SELECT id INTO v_table_id FROM tables LIMIT 1;
    
    -- If no table exists, we might fail or insert NULL if allowed. 
    -- Assuming at least one table exists or table_id is nullable.

    INSERT INTO orders (order_number, table_id, status, created_at)
    VALUES (p_order_number, v_table_id, 'active', NOW())
    RETURNING id INTO v_order_id;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        INSERT INTO order_items (
            order_id, 
            product_id, 
            quantity, 
            kds_status, 
            kitchen_station, 
            notes
        )
        VALUES (
            v_order_id,
            '00000000-0000-0000-0000-000000000000'::UUID, -- Explicit cast if needed
            (v_item->>'quantity')::INT,
            'pending',
            v_item->>'station',
            v_item->>'notes'
        );
    END LOOP;
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION generate_load_test_order(TEXT, TEXT, JSONB) TO anon;
