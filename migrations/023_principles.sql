-- 023: principles — "guiding principles of life" (title, notes, rank, focus flag). Owner-only RLS.
-- Highlighting is stored inline in title/notes as ==highlighted words== (rendered red/bold in the app).
-- Version-gated sync like cinema_items (migration 010) so the dashboard only refetches when it changes.
-- Run in Supabase SQL Editor. Verify: select * from principles;
CREATE TABLE IF NOT EXISTS public.principles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  notes text,
  rank integer NOT NULL DEFAULT 0,        -- 1 = most important; renumbered 1..N by the app
  focus boolean NOT NULL DEFAULT false,   -- "what I want to focus on" (shown in the Overview hover)
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.principles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.principles FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.principles FROM PUBLIC, anon, authenticated;  -- default grants include TRUNCATE (bypasses RLS)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.principles TO authenticated;
DROP POLICY IF EXISTS principles_owner ON public.principles;
CREATE POLICY principles_owner ON public.principles FOR ALL TO authenticated
  USING (auth.uid() = '6bc98cc0-da5f-4ae2-b83b-b2423592238c'::uuid)
  WITH CHECK (auth.uid() = '6bc98cc0-da5f-4ae2-b83b-b2423592238c'::uuid);
INSERT INTO table_versions (tbl) VALUES ('principles') ON CONFLICT (tbl) DO NOTHING;
DROP TRIGGER IF EXISTS trg_bump_ver ON public.principles;
CREATE TRIGGER trg_bump_ver AFTER INSERT OR UPDATE OR DELETE ON public.principles
  FOR EACH STATEMENT EXECUTE FUNCTION bump_table_version();
NOTIFY pgrst, 'reload schema';
