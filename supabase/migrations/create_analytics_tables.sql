-- ─────────────────────────────────────────────
--  ANALYTICS & TRACKING TABLES
--  Run this in Supabase SQL Editor
-- ─────────────────────────────────────────────

-- 1. ad_clicks (For tracking button clicks, downloads, repo links, etc.)
CREATE TABLE IF NOT EXISTS ad_clicks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  label TEXT NOT NULL,
  url TEXT DEFAULT '',
  page TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Index for fast counts
CREATE INDEX IF NOT EXISTS idx_ad_clicks_label ON ad_clicks(label);
CREATE INDEX IF NOT EXISTS idx_ad_clicks_created_at ON ad_clicks(created_at);

-- 2. visits (For tracking page visits, referrers, active users)
CREATE TABLE IF NOT EXISTS visits (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  page TEXT NOT NULL,
  referrer TEXT DEFAULT '',
  ip_address TEXT DEFAULT '',
  user_agent TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_visits_page ON visits(page);
CREATE INDEX IF NOT EXISTS idx_visits_created_at ON visits(created_at);

-- 3. searches (For tracking what users search for in the UI)
CREATE TABLE IF NOT EXISTS searches (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  query TEXT NOT NULL UNIQUE,
  count INT DEFAULT 1,
  last_searched_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. reviews (For client testimonials/messages)
CREATE TABLE IF NOT EXISTS reviews (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  company TEXT DEFAULT '',
  message TEXT NOT NULL,
  rating INT DEFAULT 5,
  visible BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now()
);
