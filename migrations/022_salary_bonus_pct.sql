-- 022: salary_history bonus becomes a % of base + bonus date; bonus $ is computed in the dashboard (not stored).
ALTER TABLE public.salary_history ADD COLUMN IF NOT EXISTS bonus_pct numeric(6,2), ADD COLUMN IF NOT EXISTS bonus_date date;
UPDATE public.salary_history SET bonus_pct = round(bonus/base_salary*100,2) WHERE bonus IS NOT NULL AND base_salary > 0 AND bonus_pct IS NULL;
NOTIFY pgrst, 'reload schema';
