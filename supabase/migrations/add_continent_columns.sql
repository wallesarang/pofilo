-- Run this in Supabase SQL Editor to add continent tracking to the database tables
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Alter visits table
ALTER TABLE visits ADD COLUMN IF NOT EXISTS continent TEXT NOT NULL DEFAULT '';

-- 2. Alter blog_view_logs table
ALTER TABLE blog_view_logs ADD COLUMN IF NOT EXISTS continent TEXT NOT NULL DEFAULT '';

-- 3. Create indices for performance
CREATE INDEX IF NOT EXISTS idx_visits_continent ON visits(continent);
CREATE INDEX IF NOT EXISTS idx_blog_view_logs_continent ON blog_view_logs(continent);
