-- Additive compatibility for the original create_analytics_tables.sql schema.
-- Retains every visit. Does not reset counters, drop tables, or alter RLS.
BEGIN;
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS useragent text DEFAULT '';
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS ip text DEFAULT '';
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS city text DEFAULT '';
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS country text DEFAULT '';
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS source text DEFAULT '';
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS continent text DEFAULT '';
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'visits' AND column_name = 'user_agent') THEN
    EXECUTE 'UPDATE public.visits SET useragent = user_agent WHERE (useragent IS NULL OR useragent = '''') AND user_agent IS NOT NULL';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'visits' AND column_name = 'ip_address') THEN
    EXECUTE 'UPDATE public.visits SET ip = ip_address WHERE (ip IS NULL OR ip = '''') AND ip_address IS NOT NULL';
  END IF;
END $$;
COMMIT;
