-- Migration: 20261202000400_add_analytics_statistics.sql
-- Description: Add admin RLS read policy on public.claims for platform-wide
-- claim totals, extend public.get_item_statistics() with time-based metrics
-- (last 7 days and last 30 days), and add public.get_claim_statistics().

-- 1. Allow authenticated admins to view all claims under RLS (for platform analytics)
DROP POLICY IF EXISTS "Admins can view all claims" ON public.claims;
CREATE POLICY "Admins can view all claims"
  ON public.claims
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- 2. Extend public.get_item_statistics() with 7-day and 30-day reported item counts
DROP FUNCTION IF EXISTS public.get_item_statistics();
CREATE FUNCTION public.get_item_statistics()
RETURNS TABLE (
  total_items BIGINT,
  lost_items BIGINT,
  found_items BIGINT,
  claimed_items BIGINT,
  returned_items BIGINT,
  items_last_7_days BIGINT,
  items_last_30_days BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    COUNT(*)::BIGINT AS total_items,
    COUNT(*) FILTER (WHERE status = 'lost')::BIGINT AS lost_items,
    COUNT(*) FILTER (WHERE status = 'found')::BIGINT AS found_items,
    COUNT(*) FILTER (WHERE status = 'claimed')::BIGINT AS claimed_items,
    COUNT(*) FILTER (WHERE status = 'returned')::BIGINT AS returned_items,
    COUNT(*) FILTER (WHERE created_at >= (now() - INTERVAL '7 days'))::BIGINT AS items_last_7_days,
    COUNT(*) FILTER (WHERE created_at >= (now() - INTERVAL '30 days'))::BIGINT AS items_last_30_days
  FROM public.items;
$$;

REVOKE ALL ON FUNCTION public.get_item_statistics() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_item_statistics() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_item_statistics() TO authenticated;

-- 3. Claim statistics function (SECURITY INVOKER respects RLS on public.claims)
CREATE OR REPLACE FUNCTION public.get_claim_statistics()
RETURNS TABLE (
  total_claims BIGINT,
  pending_claims BIGINT,
  approved_claims BIGINT,
  rejected_claims BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    COUNT(*)::BIGINT AS total_claims,
    COUNT(*) FILTER (WHERE status = 'pending')::BIGINT AS pending_claims,
    COUNT(*) FILTER (WHERE status = 'approved')::BIGINT AS approved_claims,
    COUNT(*) FILTER (WHERE status = 'rejected')::BIGINT AS rejected_claims
  FROM public.claims;
$$;

REVOKE ALL ON FUNCTION public.get_claim_statistics() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_claim_statistics() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_claim_statistics() TO authenticated;
