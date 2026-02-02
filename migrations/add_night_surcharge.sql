
-- Add night_surcharge_rs to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS night_surcharge_rs DECIMAL(10, 2) DEFAULT 0;
