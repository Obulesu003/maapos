-- RESTORE create_order_v2 RPC
-- This script recreates the missing billing function with proper security and logic.

CREATE OR REPLACE FUNCTION create_order_v2(
    p_outlet_id UUID,
    p_table_id UUID,
    p_staff_id UUID,
    p_customer_id UUID,
    p_order_type TEXT,
    p_subtotal NUMERIC,
    p_tax NUMERIC,
    p_total NUMERIC,
    p_default_payment_method TEXT DEFAULT 'cash', -- Renamed to match legacy if needed, or mapped
    p_payment_status TEXT DEFAULT 'pending',
    p_items JSONB DEFAULT '[]'::JSONB,
    p_payment_method TEXT DEFAULT NULL -- Explicit payment method arg
) RETURNS JSONB
SECURITY DEFINER -- Critical: Bypass RLS
SET search_path = public -- Secure search path
AS $$
DECLARE
    v_order_id UUID;
    v_order_number INT;
    v_item JSONB;
    v_kitchen_station TEXT;
    v_final_payment_method TEXT;
BEGIN
    -- Handle Payment Method Overlap (api.ts sends both sometimes)
    v_final_payment_method := COALESCE(p_payment_method, p_default_payment_method);

    -- 1. Insert Order
    INSERT INTO orders (
        outlet_id, table_id, customer_id, staff_id, order_type,
        subtotal, tax_amount, total_amount,
        payment_method, payment_status, status,
        created_at, updated_at
    ) VALUES (
        p_outlet_id, p_table_id, p_customer_id, p_staff_id, p_order_type,
        p_subtotal, p_tax, p_total,
        v_final_payment_method, p_payment_status, 'active',
        NOW(), NOW()
    ) RETURNING id, order_number INTO v_order_id, v_order_number;

    -- 2. Insert Order Items
    -- We join with products table to get the correct kitchen_station routing
    INSERT INTO order_items (
        order_id, product_id, product_name, 
        quantity, unit_price, total_price, 
        sale_unit, modifiers, notes, 
        kds_status, kitchen_station, 
        created_at
    )
    SELECT 
        v_order_id,
        (item->>'product_id')::UUID,
        item->>'product_name',
        (item->>'quantity')::INT,
        (item->>'unit_price')::NUMERIC,
        (item->>'total_price')::NUMERIC,
        item->>'sale_unit',
        COALESCE(item->'modifiers', '[]'::JSONB),
        item->>'notes',
        'pending', -- Default KDS status
        p.kitchen_station, -- Fetch routing from product
        NOW()
    FROM jsonb_array_elements(p_items) AS item
    LEFT JOIN products p ON p.id = (item->>'product_id')::UUID;

    -- 3. Return Success
    RETURN jsonb_build_object(
        'success', true,
        'id', v_order_id,
        'orderNumber', v_order_number, -- api.ts expects camelCase often, checking...
        'order_number', v_order_number -- Send both to be safe
    );

EXCEPTION WHEN OTHERS THEN
    -- Log error and re-raise (or return json error)
    RAISE NOTICE 'Error in create_order_v2: %', SQLERRM;
    RETURN jsonb_build_object('success', false, 'message', SQLERRM);
END;
$$ LANGUAGE plpgsql;

-- Grant Permissions
GRANT EXECUTE ON FUNCTION create_order_v2 TO authenticated;
GRANT EXECUTE ON FUNCTION create_order_v2 TO anon;
GRANT EXECUTE ON FUNCTION create_order_v2 TO service_role;

-- Ensure Sequence Access
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon;
