-- Migration: 20261202000100_create_item_images_bucket.sql
-- Description: Create the item-images Storage bucket (if it does not exist) and minimal RLS policies.

-- 1. Create public bucket 'item-images' with 5 MB limit and allowed image MIME types (reuse if already exists)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'item-images',
  'item-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- 2. Storage RLS Policies scoped strictly to the 'item-images' bucket

-- Allow public read access only to objects inside 'item-images' so item photos render cleanly
DROP POLICY IF EXISTS "Public can view item images" ON storage.objects;
CREATE POLICY "Public can view item images"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'item-images');

-- Allow authenticated users to upload images only into their own user_id/ folder
DROP POLICY IF EXISTS "Authenticated users can upload own item images" ON storage.objects;
CREATE POLICY "Authenticated users can upload own item images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'item-images'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );

-- Allow authenticated users to delete only their own uploaded images (supports failed-insert cleanup)
DROP POLICY IF EXISTS "Authenticated users can delete own item images" ON storage.objects;
CREATE POLICY "Authenticated users can delete own item images"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'item-images'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );
