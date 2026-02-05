-- FIX: Add missing variant_id column to inventory_transactions
ALTER TABLE inventory_transactions ADD COLUMN IF NOT EXISTS variant_id UUID REFERENCES stock_variants(id);

-- Verify
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'inventory_transactions' AND column_name = 'variant_id';
