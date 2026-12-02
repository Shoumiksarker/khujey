-- Migration: 20261129000200_create_categories_table.sql
-- Description: Create categories reference table with unique constraint and RLS for authenticated reads.

-- 1. Create categories table
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (char_length(trim(name)) > 0),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Index for name lookups
CREATE INDEX IF NOT EXISTS categories_name_idx ON public.categories(name);

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policy: Authenticated users can view categories
DROP POLICY IF EXISTS "Authenticated users can read categories" ON public.categories;
CREATE POLICY "Authenticated users can read categories"
  ON public.categories
  FOR SELECT
  TO authenticated
  USING (true);

-- No INSERT, UPDATE, or DELETE policies are granted to authenticated users.
-- This ensures normal users cannot modify categories.
