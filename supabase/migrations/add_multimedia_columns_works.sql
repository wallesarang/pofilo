-- ─────────────────────────────────────────────
--  ALTER WORKS TABLE — Run this in Supabase SQL Editor
--  This adds the missing columns for the new admin functionality
-- ─────────────────────────────────────────────

ALTER TABLE works
  ADD COLUMN IF NOT EXISTS client TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS month TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS year TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS services TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS review TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS logo_full_view_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS desktop_view_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS phone_view_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS mobile_image_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS mainImageUrl TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS gallery JSONB DEFAULT '[]'::jsonb;
