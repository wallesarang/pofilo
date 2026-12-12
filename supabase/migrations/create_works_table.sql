-- ─────────────────────────────────────────────
--  WORKS TABLE — Run this in Supabase SQL Editor
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS works (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT DEFAULT '',
  category    TEXT NOT NULL DEFAULT 'Website',
  tech        TEXT DEFAULT '',
  image_url   TEXT DEFAULT '',
  link        TEXT DEFAULT '',
  sort_order  INT DEFAULT 0,
  visible     BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT now(),
  updated_at  TIMESTAMPTZ DEFAULT now()
);

-- Index for fast category filtering
CREATE INDEX IF NOT EXISTS idx_works_category ON works(category);
CREATE INDEX IF NOT EXISTS idx_works_visible ON works(visible);
CREATE INDEX IF NOT EXISTS idx_works_sort_order ON works(sort_order);

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_works_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS works_updated_at ON works;
CREATE TRIGGER works_updated_at
  BEFORE UPDATE ON works
  FOR EACH ROW
  EXECUTE FUNCTION update_works_updated_at();

-- ─────────────────────────────────────────────
--  SAMPLE TEST DATA (SEED DATA)
-- ─────────────────────────────────────────────

INSERT INTO works (title, description, category, tech, image_url, link, sort_order) VALUES
('Sarang Portfolio', 'A premium, cinematic open-source portfolio with 3D interactions and smooth scroll animations.', 'Website', 'Next.js · WebGL · GSAP', 'https://images.unsplash.com/photo-1547658719-da2b51169166?q=80&w=1600&auto=format&fit=crop', 'https://github.com/Sarang/portfolio', 1),
('Neo-Brutalism UI Kit', 'High-contrast, bold, and energetic user interface design system tailored for modern web apps.', 'Designs', 'Figma · React · Tailwind', 'https://images.unsplash.com/photo-1561070791-2526d30994b5?q=80&w=1600&auto=format&fit=crop', '', 2),
('Urban Architecture', 'A photographic exploration of structural symmetry in modern metropolitan environments.', 'Photos', 'Photography · Lightroom', 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=1600&auto=format&fit=crop', '', 3),
('Cinematic Reel 2026', 'A dynamic showreel highlighting the best motion graphics and video editing projects of the year.', 'Videos', 'After Effects · Premiere Pro', 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?q=80&w=1600&auto=format&fit=crop', '', 4),
('E-Commerce Redesign', 'Complete overhaul of an online boutique shopping experience with a focus on conversion rate optimization.', 'Website', 'Next.js · Stripe · Supabase', 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?q=80&w=1600&auto=format&fit=crop', '', 5);
