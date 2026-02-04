-- Migration: Allow category deletion by setting products.category_id to NULL
-- This fixes the "failed to delete category" error

-- Step 1: Drop the existing foreign key constraint
ALTER TABLE products 
DROP CONSTRAINT IF EXISTS products_category_id_fkey;

-- Step 2: Re-add the constraint with ON DELETE SET NULL
ALTER TABLE products 
ADD CONSTRAINT products_category_id_fkey 
FOREIGN KEY (category_id) 
REFERENCES categories(id) 
ON DELETE SET NULL;
