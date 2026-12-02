-- Migration: 20261129000400_create_claims_table.sql
-- Description: Create claims table with constraints, foreign keys, unique constraint, indexes, trigger, and Row Level Security (RLS) policies.

-- 1. Create claims table
CREATE TABLE IF NOT EXISTS public.claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  claimant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message TEXT NOT NULL CHECK (char_length(trim(message)) > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT claims_item_claimant_unique UNIQUE (item_id, claimant_id)
);

-- 2. Performance indexes
CREATE INDEX IF NOT EXISTS claims_item_id_idx ON public.claims(item_id);
CREATE INDEX IF NOT EXISTS claims_claimant_id_idx ON public.claims(claimant_id);
CREATE INDEX IF NOT EXISTS claims_status_idx ON public.claims(status);
CREATE INDEX IF NOT EXISTS claims_created_at_idx ON public.claims(created_at DESC);

-- 3. Automatic updated_at trigger
DROP TRIGGER IF EXISTS set_claims_updated_at ON public.claims;
CREATE TRIGGER set_claims_updated_at
  BEFORE UPDATE ON public.claims
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies

-- Policy 1: Authenticated users can insert a claim only under their own claimant_id
DROP POLICY IF EXISTS "Users can insert their own claims" ON public.claims;
CREATE POLICY "Users can insert their own claims"
  ON public.claims
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = claimant_id);

-- Policy 2: Users can view their own claims, and item owners can view claims submitted for their own items
DROP POLICY IF EXISTS "Users and item owners can view claims" ON public.claims;
CREATE POLICY "Users and item owners can view claims"
  ON public.claims
  FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = claimant_id
    OR
    EXISTS (
      SELECT 1 FROM public.items
      WHERE public.items.id = claims.item_id
        AND public.items.user_id = (SELECT auth.uid())
    )
  );

-- Policy 3: Claimants can update only their own claims and only while status is pending
DROP POLICY IF EXISTS "Claimants can update their own pending claims" ON public.claims;
CREATE POLICY "Claimants can update their own pending claims"
  ON public.claims
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT auth.uid()) = claimant_id
    AND status = 'pending'
  )
  WITH CHECK (
    (SELECT auth.uid()) = claimant_id
    AND status = 'pending'
  );

-- Policy 4: Claimants can delete only their own claims and only while status is pending
DROP POLICY IF EXISTS "Claimants can delete their own pending claims" ON public.claims;
CREATE POLICY "Claimants can delete their own pending claims"
  ON public.claims
  FOR DELETE
  TO authenticated
  USING (
    (SELECT auth.uid()) = claimant_id
    AND status = 'pending'
  );
