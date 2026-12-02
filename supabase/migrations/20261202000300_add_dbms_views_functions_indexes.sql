-- Migration: 20261202000300_add_dbms_views_functions_indexes.sql
-- Description: Add PostgreSQL VIEW (public.item_details with security_invoker),
-- aggregate & GROUP BY functions (get_item_statistics, get_category_item_counts,
-- get_report_status_counts), and targeted query indexes without duplicating
-- existing indexes, triggers, or constraints.

-- ============================================================================
-- 1. Targeted Indexes (non-duplicate, aligned with actual KHUJEY queries)
-- ============================================================================
CREATE INDEX IF NOT EXISTS items_date_lost_found_idx
  ON public.items(date_lost_found DESC);

CREATE INDEX IF NOT EXISTS items_status_created_at_idx
  ON public.items(status, created_at DESC);

CREATE INDEX IF NOT EXISTS items_location_idx
  ON public.items(location);

-- ============================================================================
-- 2. Read-only Item Discovery VIEW (public.item_details)
-- Uses security_invoker = true so caller RLS on items, categories, and profiles
-- is strictly enforced. Only non-sensitive owner_name is joined from profiles.
-- ============================================================================
CREATE OR REPLACE VIEW public.item_details
WITH (security_invoker = true) AS
SELECT
  i.id,
  i.user_id,
  i.category_id,
  i.title,
  i.description,
  i.status,
  i.location,
  i.date_lost_found,
  i.image_url,
  COALESCE(c.name, 'Uncategorized') AS category_name,
  p.full_name AS owner_name,
  i.created_at,
  i.updated_at
FROM public.items i
LEFT JOIN public.categories c ON c.id = i.category_id
LEFT JOIN public.profiles p ON p.id = i.user_id;

REVOKE ALL ON public.item_details FROM PUBLIC;
REVOKE ALL ON public.item_details FROM anon;
GRANT SELECT ON public.item_details TO authenticated;

-- ============================================================================
-- 3. Aggregate Statistics Function: public.get_item_statistics()
-- Computes item counts across statuses inside PostgreSQL using COUNT(*) FILTER.
-- SECURITY INVOKER respects RLS on public.items.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_item_statistics()
RETURNS TABLE (
  total_items BIGINT,
  lost_items BIGINT,
  found_items BIGINT,
  claimed_items BIGINT,
  returned_items BIGINT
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
    COUNT(*) FILTER (WHERE status = 'returned')::BIGINT AS returned_items
  FROM public.items;
$$;

REVOKE ALL ON FUNCTION public.get_item_statistics() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_item_statistics() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_item_statistics() TO authenticated;

-- ============================================================================
-- 4. GROUP BY Function: public.get_category_item_counts()
-- Joins public.categories with public.items and groups counts by category.
-- SECURITY INVOKER respects RLS on public.categories and public.items.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_category_item_counts()
RETURNS TABLE (
  category_id UUID,
  category_name TEXT,
  item_count BIGINT,
  lost_count BIGINT,
  found_count BIGINT,
  returned_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    c.id AS category_id,
    c.name AS category_name,
    COUNT(i.id)::BIGINT AS item_count,
    COUNT(i.id) FILTER (WHERE i.status = 'lost')::BIGINT AS lost_count,
    COUNT(i.id) FILTER (WHERE i.status = 'found')::BIGINT AS found_count,
    COUNT(i.id) FILTER (WHERE i.status = 'returned')::BIGINT AS returned_count
  FROM public.categories c
  LEFT JOIN public.items i ON i.category_id = c.id
  GROUP BY c.id, c.name
  ORDER BY item_count DESC, c.name ASC;
$$;

REVOKE ALL ON FUNCTION public.get_category_item_counts() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_category_item_counts() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_category_item_counts() TO authenticated;

-- ============================================================================
-- 5. GROUP BY Function: public.get_report_status_counts()
-- Groups moderation reports by status inside PostgreSQL.
-- SECURITY INVOKER ensures admins aggregate all reports while normal users
-- only aggregate reports visible to them under RLS.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_report_status_counts()
RETURNS TABLE (
  status TEXT,
  report_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    r.status,
    COUNT(*)::BIGINT AS report_count
  FROM public.reports r
  GROUP BY r.status
  ORDER BY r.status ASC;
$$;

REVOKE ALL ON FUNCTION public.get_report_status_counts() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_report_status_counts() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_report_status_counts() TO authenticated;
