-- Migration: 20261202000500_add_owner_claim_management_rls.sql
-- Description: Fix missing RLS policies discovered during end-to-end QA:
-- 1. Allow item owners to approve/reject pending claims submitted for their own items.
-- 2. Allow item owners to view claimant profile details for claims on their own items.

DROP POLICY IF EXISTS "Item owners can update pending claims" ON public.claims;
CREATE POLICY "Item owners can update pending claims"
  ON public.claims
  FOR UPDATE
  TO authenticated
  USING (
    status = 'pending'
    AND EXISTS (
      SELECT 1
      FROM public.items
      WHERE public.items.id = claims.item_id
        AND public.items.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    status IN ('approved', 'rejected')
    AND EXISTS (
      SELECT 1
      FROM public.items
      WHERE public.items.id = claims.item_id
        AND public.items.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Item owners can view claimant profiles" ON public.profiles;
CREATE POLICY "Item owners can view claimant profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.claims c
      JOIN public.items i ON i.id = c.item_id
      WHERE c.claimant_id = profiles.id
        AND i.user_id = (SELECT auth.uid())
    )
  );
