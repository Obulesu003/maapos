-- Check if image_url exists
SELECT column_name 
FROM information_schema.columns 
WHERE table_name = 'products' AND column_name = 'image_url';
