-- ========================================================
-- FIX: Remove Duplicate create_order_with_inventory Functions
-- Run this in Supabase SQL Editor BEFORE running FINAL_MASTER_UPDATE.sql
-- ========================================================

-- Drop ALL existing overloads of the function
DROP FUNCTION IF EXISTS public.create_order_with_inventory(uuid, uuid, uuid, uuid, text, numeric, numeric, numeric, text, jsonb);
DROP FUNCTION IF EXISTS public.create_order_with_inventory(uuid, uuid, uuid, text, numeric, numeric, numeric, text, jsonb, uuid);

-- Now the FINAL_MASTER_UPDATE.sql can safely recreate it with the correct signature.
