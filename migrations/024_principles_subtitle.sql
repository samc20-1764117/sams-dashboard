-- 024: principles.subtitle — short one-line summary shown on card view (list view shows everything).
-- Run in Supabase SQL Editor.
ALTER TABLE public.principles ADD COLUMN IF NOT EXISTS subtitle text;
NOTIFY pgrst, 'reload schema';
