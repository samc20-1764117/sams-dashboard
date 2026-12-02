-- 021: salary_history — CONFIDENTIAL. Owner-only; no anon/public access; no realtime; no version trigger.
-- Run in Supabase SQL Editor. Verify at bottom.
CREATE TABLE IF NOT EXISTS public.salary_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  effective_date date NOT NULL,
  annual_salary numeric(12,2) NOT NULL,
  bonus numeric(12,2),
  employer text,
  title text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.salary_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_history FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.salary_history FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.salary_history TO authenticated;
DROP POLICY IF EXISTS salary_history_owner ON public.salary_history;
CREATE POLICY salary_history_owner ON public.salary_history FOR ALL TO authenticated
  USING (auth.uid() = '6bc98cc0-da5f-4ae2-b83b-b2423592238c'::uuid)
  WITH CHECK (auth.uid() = '6bc98cc0-da5f-4ae2-b83b-b2423592238c'::uuid);
-- Make sure it is NOT broadcast over realtime (only if a publication exists)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='salary_history') THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.salary_history;
  END IF;
END $$;
-- Verify: 1 policy (owner), rls on+forced, no anon/public grants, not in realtime
-- select relrowsecurity, relforcerowsecurity from pg_class where relname='salary_history';
-- select policyname, roles, qual from pg_policies where tablename='salary_history';
-- select grantee, privilege_type from information_schema.role_table_grants where table_name='salary_history';
