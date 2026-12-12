-- ─────────────────────────────────────────────
--  OPEN SOURCE PROJECTS TABLE — Run this in Supabase SQL Editor
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS open_source_projects (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title         TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  github_repo   TEXT DEFAULT '',
  download_url  TEXT NOT NULL DEFAULT '',
  demo_url      TEXT DEFAULT '',
  category      TEXT NOT NULL DEFAULT 'Code',
  image_url     TEXT DEFAULT '',
  sort_order    INT DEFAULT 0,
  visible       BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

-- Index for filtering
CREATE INDEX IF NOT EXISTS idx_open_source_category ON open_source_projects(category);
CREATE INDEX IF NOT EXISTS idx_open_source_visible ON open_source_projects(visible);
CREATE INDEX IF NOT EXISTS idx_open_source_sort_order ON open_source_projects(sort_order);

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_open_source_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS open_source_updated_at ON open_source_projects;
CREATE TRIGGER open_source_updated_at
  BEFORE UPDATE ON open_source_projects
  FOR EACH ROW
  EXECUTE FUNCTION update_open_source_updated_at();

-- ─────────────────────────────────────────────
--  SEED DATA
-- ─────────────────────────────────────────────

INSERT INTO open_source_projects (title, description, github_repo, download_url, demo_url, category, image_url, sort_order) VALUES
(
  'Cinematic Video Overlays Pack', 
  'A curated collection of film burn overlays, grain transitions, and premium light leaks for video editors and content creators.', 
  '', 
  'https://github.com/5araang/nextjs-cinematic-portfolio/archive/refs/heads/main.zip', 
  'https://youtube.com', 
  'Videos', 
  'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?q=80&w=800&auto=format&fit=crop', 
  1
),
(
  'GSAP ScrollTrigger Templates', 
  'Highly-optimized, reuseable boilerplate configurations for parallax landing pages and scroll-pinned WebGL animations.', 
  '5araang/nextjs-cinematic-portfolio', 
  'https://github.com/5araang/nextjs-cinematic-portfolio/archive/refs/heads/main.zip', 
  'https://sarang-space.site', 
  'Code', 
  'https://images.unsplash.com/photo-1547658719-da2b51169166?q=80&w=800&auto=format&fit=crop', 
  2
);
