-- Run this in Supabase SQL Editor
-- Stores individual view events with device, source, country, state data

CREATE TABLE IF NOT EXISTS blog_view_logs (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  blog_id     UUID        NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
  viewed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  device_type TEXT        NOT NULL DEFAULT 'desktop',  -- mobile | tablet | desktop
  source      TEXT        NOT NULL DEFAULT 'direct',   -- direct | email | social | search | referral
  country     TEXT        NOT NULL DEFAULT '',
  state       TEXT        NOT NULL DEFAULT '',         -- region/state code e.g. KL, MH, CA
  referrer    TEXT        NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_blog_view_logs_blog_id   ON blog_view_logs(blog_id);
CREATE INDEX IF NOT EXISTS idx_blog_view_logs_viewed_at ON blog_view_logs(viewed_at DESC);

-- If table already exists, run this instead:
-- ALTER TABLE blog_view_logs ADD COLUMN IF NOT EXISTS state TEXT NOT NULL DEFAULT '';
