-- Add is_archived column to products table for soft delete support
ALTER TABLE products 
ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT false;

-- Update existing records to have is_archived = false
UPDATE products SET is_archived = false WHERE is_archived IS NULL;
