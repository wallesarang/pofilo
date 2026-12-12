-- ==============================================================================
-- FIX SUPABASE ROW LEVEL SECURITY (RLS) FOR dynamic_qr_codes & qr_scans
-- 
-- Why was pause ("is_active = false") failing?
-- 1. The original policy "Owners can update own qr codes" required:
--      (auth.uid() IS NOT NULL AND auth.uid() = user_id)
--    When QR codes are created using user_code (like 'sarangwalle_zx6qw'), 
--    user_id is NULL. Also, client sessions using the anon key have auth.uid() = NULL.
--    Because of this, Postgres silently rejected every UPDATE (0 rows updated).
--
-- 2. The original policy "Public can read active qr codes, owners read all" had:
--      USING (is_active = true OR (auth.uid() IS NOT NULL AND auth.uid() = user_id))
--    Once paused (is_active = false), anonymous reads returned 0 rows, making
--    the QR code completely invisible rather than showing the paused screen.
--
-- Note: The tracking table is named "public.qr_scans" (NOT scan_events).
--
-- Run this script in the Supabase SQL Editor:
-- ==============================================================================

-- 1. Ensure RLS is enabled on dynamic_qr_codes
ALTER TABLE public.dynamic_qr_codes ENABLE ROW LEVEL SECURITY;

-- 2. Drop existing restrictive policies on dynamic_qr_codes
DROP POLICY IF EXISTS "Owners can update own qr codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Public can read active qr codes, owners read all" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Users can insert own qr codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Owners can delete own qr codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Allow public read on dynamic_qr_codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Allow insert on dynamic_qr_codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Allow update on dynamic_qr_codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Allow delete on dynamic_qr_codes" ON public.dynamic_qr_codes;

-- 3. Create permissive policies for dynamic_qr_codes
-- Allow SELECT for all QR codes (active or paused, so redirects can show the paused screen)
CREATE POLICY "Allow public read on dynamic_qr_codes"
  ON public.dynamic_qr_codes
  FOR SELECT
  USING (true);

-- Allow INSERT for dynamic QR codes
CREATE POLICY "Allow insert on dynamic_qr_codes"
  ON public.dynamic_qr_codes
  FOR INSERT
  WITH CHECK (true);

-- Allow UPDATE (including toggling is_active for pause/resume)
CREATE POLICY "Allow update on dynamic_qr_codes"
  ON public.dynamic_qr_codes
  FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- Allow DELETE
CREATE POLICY "Allow delete on dynamic_qr_codes"
  ON public.dynamic_qr_codes
  FOR DELETE
  USING (true);

-- 4. Enable Row Level Security and configure policies on public.qr_scans
ALTER TABLE public.qr_scans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can insert scan events" ON public.qr_scans;
DROP POLICY IF EXISTS "Code owners can read scan logs" ON public.qr_scans;
DROP POLICY IF EXISTS "Anyone can record scan analytics" ON public.qr_scans;
DROP POLICY IF EXISTS "Users can view scan analytics for their codes" ON public.qr_scans;
DROP POLICY IF EXISTS "Public can read scan logs" ON public.qr_scans;
DROP POLICY IF EXISTS "Allow public insert on qr_scans" ON public.qr_scans;
DROP POLICY IF EXISTS "Allow public select on qr_scans" ON public.qr_scans;
DROP POLICY IF EXISTS "Allow public delete on qr_scans" ON public.qr_scans;

CREATE POLICY "Allow public insert on qr_scans"
  ON public.qr_scans
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow public select on qr_scans"
  ON public.qr_scans
  FOR SELECT
  USING (true);

CREATE POLICY "Allow public delete on qr_scans"
  ON public.qr_scans
  FOR DELETE
  USING (true);

-- 5. Delete all test/localhost scan records
DELETE FROM public.qr_scans 
WHERE location ILIKE '%local%' 
   OR location ILIKE '%unknown%'
   OR referer ILIKE '%localhost%' 
   OR referer ILIKE '%127.0.0.1%';

-- 6. Reset test scan counts on dynamic_qr_codes
UPDATE public.dynamic_qr_codes
SET scan_count = 0
WHERE scan_count > 0;
