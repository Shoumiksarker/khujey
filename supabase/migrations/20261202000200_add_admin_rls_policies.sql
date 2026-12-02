-- Migration: 20261202000200_add_admin_rls_policies.sql
-- Description: Add helper functions and RLS policies allowing authenticated admin users
-- (profiles.role = 'admin') to moderate reports and items while keeping RLS enabled
-- and preventing non-admin users from escalating their own role.

-- 1. Helper functions (SECURITY DEFINER avoids recursive RLS lookups on public.profiles)
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = (SELECT auth.uid())
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- 2. public.profiles: allow admins to view profiles for moderation,
-- and prevent non-admin users from changing their own role.
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND (role = public.get_my_role() OR public.is_admin())
  );

-- 3. public.reports: allow admins to read and update moderation report statuses
DROP POLICY IF EXISTS "Admins can view all reports" ON public.reports;
CREATE POLICY "Admins can view all reports"
  ON public.reports
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can update reports" ON public.reports;
CREATE POLICY "Admins can update reports"
  ON public.reports
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4. public.items: allow admins to remove inappropriate items
-- Existing ON DELETE CASCADE foreign keys on public.claims and public.reports handle cleanup.
DROP POLICY IF EXISTS "Admins can delete any item" ON public.items;
CREATE POLICY "Admins can delete any item"
  ON public.items
  FOR DELETE
  TO authenticated
  USING (public.is_admin());
