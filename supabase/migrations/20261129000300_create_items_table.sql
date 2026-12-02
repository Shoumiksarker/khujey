-- Migration: 20261129000300_create_items_table.sql
-- Description: Create items table with constraints, foreign keys, indexes, trigger, and Row Level Security (RLS) policies.

-- 1. Create items table
CREATE TABLE IF NOT EXISTS public.items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id),
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  description TEXT NOT NULL CHECK (char_length(trim(description)) > 0),
  status TEXT NOT NULL DEFAULT 'lost' CHECK (status IN ('lost', 'found', 'claimed', 'returned')),
  location TEXT NOT NULL CHECK (char_length(trim(location)) > 0),
  date_lost_found DATE NOT NULL,
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Performance indexes
CREATE INDEX IF NOT EXISTS items_user_id_idx ON public.items(user_id);
CREATE INDEX IF NOT EXISTS items_category_id_idx ON public.items(category_id);
CREATE INDEX IF NOT EXISTS items_status_idx ON public.items(status);
CREATE INDEX IF NOT EXISTS items_created_at_idx ON public.items(created_at DESC);

-- 3. Automatic updated_at trigger
DROP TRIGGER IF EXISTS set_items_updated_at ON public.items;
CREATE TRIGGER set_items_updated_at
  BEFORE UPDATE ON public.items
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies

-- Policy 1: Authenticated users can read items
DROP POLICY IF EXISTS "Authenticated users can read items" ON public.items;
CREATE POLICY "Authenticated users can read items"
  ON public.items
  FOR SELECT
  TO authenticated
  USING (true);

-- Policy 2: Authenticated users can insert an item only when user_id matches their authenticated auth.uid()
DROP POLICY IF EXISTS "Users can insert their own items" ON public.items;
CREATE POLICY "Users can insert their own items"
  ON public.items
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Policy 3: Authenticated users can update only their own items
DROP POLICY IF EXISTS "Users can update their own items" ON public.items;
CREATE POLICY "Users can update their own items"
  ON public.items
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Policy 4: Authenticated users can delete only their own items
DROP POLICY IF EXISTS "Users can delete their own items" ON public.items;
CREATE POLICY "Users can delete their own items"
  ON public.items
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);
