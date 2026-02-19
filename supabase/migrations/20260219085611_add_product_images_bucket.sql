-- Create product-images storage bucket for dish photos
-- Mirrors the outlet-logos bucket pattern

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true,
  5242880,  -- 5MB
  ARRAY['image/png', 'image/jpeg', 'image/webp']
) ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Upload policy: any authenticated user can upload product images
DROP POLICY IF EXISTS product_image_upload ON storage.objects;

CREATE POLICY product_image_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images');

-- Update policy: any authenticated user can update product images
DROP POLICY IF EXISTS product_image_update ON storage.objects;

CREATE POLICY product_image_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'product-images');

-- Read policy: public (product images shown on menu, POS, receipts)
DROP POLICY IF EXISTS product_image_read_public ON storage.objects;

CREATE POLICY product_image_read_public ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'product-images');
