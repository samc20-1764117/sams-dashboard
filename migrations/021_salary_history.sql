-- 021: salary_history — CONFIDENTIAL. Owner-only; no anon/public access; no realtime; no version trigger.
-- Required: effective_date + company only (matches Subscriptions' name-only rule).
-- % increase, inflation, real (inflation-adjusted) change are computed in the dashboard — NOT stored.
DROP TABLE IF EXISTS public.salary_history;
CREATE TABLE public.salary_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  effective_date date NOT NULL,        -- when the change happened
  company text NOT NULL,
  role_title text,
  base_salary numeric(12,2),  -- annual base
  bonus numeric(12,2),                 -- annual target/actual bonus
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.salary_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_history FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.salary_history FROM PUBLIC, anon, authenticated;  -- default grants include TRUNCATE (bypasses RLS)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.salary_history TO authenticated;
CREATE POLICY salary_history_owner ON public.salary_history FOR ALL TO authenticated
  USING (auth.uid() = '6bc98cc0-da5f-4ae2-b83b-b2423592238c'::uuid)
  WITH CHECK (auth.uid() = '6bc98cc0-da5f-4ae2-b83b-b2423592238c'::uuid);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='salary_history') THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.salary_history;
  END IF;
END $$;
NOTIFY pgrst, 'reload schema';
