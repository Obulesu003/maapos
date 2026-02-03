-- Add Missing 'Tier' Column
-- This fixes the schema mismatch

ALTER TABLE customers 
ADD COLUMN IF NOT EXISTS tier VARCHAR(20) DEFAULT 'Bronze';

-- Verify it worked
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'customers' AND column_name = 'tier';
