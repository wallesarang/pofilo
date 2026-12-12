-- ─────────────────────────────────────────────────────────────────────────────
--  NOTIFICATIONS TABLE — Run this in Supabase SQL Editor
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS notifications (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title       TEXT NOT NULL,
  message     TEXT NOT NULL DEFAULT '',
  type        TEXT NOT NULL DEFAULT 'custom', -- 'project', 'open_source', 'blog', 'work', 'custom', 'announcement'
  link        TEXT DEFAULT '',
  image_url   TEXT DEFAULT '',
  visible     BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT now(),
  updated_at  TIMESTAMPTZ DEFAULT now()
);

-- Index for high-performance sorting and filtering
CREATE INDEX IF NOT EXISTS idx_notifications_visible ON notifications(visible);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications(type);

-- Row Level Security (RLS)
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist before recreating
DROP POLICY IF EXISTS "notifications_public_read" ON notifications;
DROP POLICY IF EXISTS "notifications_service_all" ON notifications;

-- Public read access for active notifications
CREATE POLICY "notifications_public_read" ON notifications
  FOR SELECT
  USING (visible = TRUE);

-- Service role full access for create/update/delete
CREATE POLICY "notifications_service_all" ON notifications
  USING (auth.role() = 'service_role');

-- Auto-update updated_at timestamp trigger
CREATE OR REPLACE FUNCTION update_notifications_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS notifications_updated_at ON notifications;
CREATE TRIGGER notifications_updated_at
  BEFORE UPDATE ON notifications
  FOR EACH ROW
  EXECUTE FUNCTION update_notifications_updated_at();

-- Initial Seed Data
INSERT INTO notifications (title, message, type, link, visible)
VALUES 
  ('Cinematic Portfolio v2', 'Cinematic Portfolio v2 new arrived. Explore our dynamic interactive portfolio experience.', 'project', '/projects', TRUE)
ON CONFLICT DO NOTHING;
