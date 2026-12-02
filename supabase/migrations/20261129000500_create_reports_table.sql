-- Migration: 20261129000500_create_reports_table.sql
-- Description: Create reports table with constraints, foreign keys, unique constraint, indexes, trigger, and Row Level Security (RLS) policies.

-- 1. Create reports table
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  reported_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) > 0),
  description TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT reports_item_reported_by_unique UNIQUE (item_id, reported_by)
);

-- 2. Performance indexes
CREATE INDEX IF NOT EXISTS reports_item_id_idx ON public.reports(item_id);
CREATE INDEX IF NOT EXISTS reports_reported_by_idx ON public.reports(reported_by);
CREATE INDEX IF NOT EXISTS reports_status_idx ON public.reports(status);
CREATE INDEX IF NOT EXISTS reports_created_at_idx ON public.reports(created_at DESC);

-- 3. Automatic updated_at trigger
DROP TRIGGER IF EXISTS set_reports_updated_at ON public.reports;
CREATE TRIGGER set_reports_updated_at
  BEFORE UPDATE ON public.reports
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies

-- Policy 1: Authenticated users can insert reports only under their own user id
DROP POLICY IF EXISTS "Users can insert their own reports" ON public.reports;
CREATE POLICY "Users can insert their own reports"
  ON public.reports
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = reported_by);

-- Policy 2: Users can view only their own submitted reports
DROP POLICY IF EXISTS "Users can view their own reports" ON public.reports;
CREATE POLICY "Users can view their own reports"
  ON public.reports
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = reported_by);

-- No UPDATE or DELETE policies are granted to normal users.
-- Submitted reports cannot be altered or removed by standard users.
