-- ══════════════════════════════════════════════════════════════════════════════
-- SARANG PORTFOLIO — FULL DATABASE SETUP
-- Run this entire script once in Supabase → SQL Editor → New Query → Run
-- ══════════════════════════════════════════════════════════════════════════════


-- ─────────────────────────────────────────────────────────────────────────────
-- 1. WORKS  (main portfolio gallery — websites, videos, designs, photos)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS works (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    title        TEXT        NOT NULL,
    description  TEXT        NOT NULL DEFAULT '',
    category     TEXT        NOT NULL DEFAULT 'Website',  -- Website | Designs | Photos | Videos
    tech         TEXT        NOT NULL DEFAULT '',         -- comma-separated tags
    image_url    TEXT        NOT NULL DEFAULT '',
    link         TEXT        NOT NULL DEFAULT '',
    sort_order   INTEGER     NOT NULL DEFAULT 0,
    visible      BOOLEAN     NOT NULL DEFAULT TRUE,
    gallery      JSONB       NOT NULL DEFAULT '[]',       -- array of extra image URLs
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_works_category   ON works(category);
CREATE INDEX IF NOT EXISTS idx_works_visible    ON works(visible);
CREATE INDEX IF NOT EXISTS idx_works_sort_order ON works(sort_order);


-- ─────────────────────────────────────────────────────────────────────────────
-- 2. PROJECTS  (individual case-study pages — /project/:id)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS projects (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    title        TEXT        NOT NULL,
    description  TEXT        NOT NULL DEFAULT '',
    category     TEXT        NOT NULL DEFAULT 'Website',
    tech         TEXT        NOT NULL DEFAULT '',
    image_url    TEXT        NOT NULL DEFAULT '',
    link         TEXT        NOT NULL DEFAULT '',
    sort_order   INTEGER     NOT NULL DEFAULT 0,
    visible      BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_category   ON projects(category);
CREATE INDEX IF NOT EXISTS idx_projects_visible    ON projects(visible);
CREATE INDEX IF NOT EXISTS idx_projects_sort_order ON projects(sort_order);


-- ─────────────────────────────────────────────────────────────────────────────
-- 3. INQUIRIES  (contact form submissions)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inquiries (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT        NOT NULL,
    email      TEXT        NOT NULL DEFAULT '',
    message    TEXT        NOT NULL DEFAULT '',
    ip         TEXT        NOT NULL DEFAULT '',   -- used for rate limiting (3/day per IP)
    read       BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inquiries_ip         ON inquiries(ip);
CREATE INDEX IF NOT EXISTS idx_inquiries_created_at ON inquiries(created_at DESC);


-- ─────────────────────────────────────────────────────────────────────────────
-- 4. REVIEWS  (client testimonials shown on site)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reviews (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    author     TEXT        NOT NULL,
    role       TEXT        NOT NULL DEFAULT '',
    company    TEXT        NOT NULL DEFAULT '',
    content    TEXT        NOT NULL,
    rating     INTEGER     NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
    avatar     TEXT        NOT NULL DEFAULT '',  -- URL to avatar image
    approved   BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_approved ON reviews(approved);


-- ─────────────────────────────────────────────────────────────────────────────
-- 5. VISITS  (page view analytics)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS visits (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    page       TEXT        NOT NULL DEFAULT '/',
    referrer   TEXT        NOT NULL DEFAULT '',
    userAgent  TEXT        NOT NULL DEFAULT '',
    ip         TEXT        NOT NULL DEFAULT '',
    country    TEXT        NOT NULL DEFAULT '',
    city       TEXT        NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_visits_created_at ON visits(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_visits_page       ON visits(page);


-- ─────────────────────────────────────────────────────────────────────────────
-- 6. AD_CLICKS  (tracked link click analytics)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ad_clicks (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    label      TEXT        NOT NULL,   -- e.g. "Open Source Repository", "GitHub"
    url        TEXT        NOT NULL,
    page       TEXT        NOT NULL DEFAULT '/',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ad_clicks_label      ON ad_clicks(label);
CREATE INDEX IF NOT EXISTS idx_ad_clicks_created_at ON ad_clicks(created_at DESC);


-- ─────────────────────────────────────────────────────────────────────────────
-- 7. SEARCHES  (search query tracking — count-based deduplication)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS searches (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    query         TEXT        NOT NULL UNIQUE,
    count         INTEGER     NOT NULL DEFAULT 1,
    last_searched TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_searches_count ON searches(count DESC);


-- ─────────────────────────────────────────────────────────────────────────────
-- 8. SETTINGS  (key-value config: social links, coming-soon toggle, etc.)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS settings (
    key   TEXT  PRIMARY KEY,
    value JSONB NOT NULL DEFAULT '{}'
);

-- Seed default settings
INSERT INTO settings (key, value) VALUES
    ('social_links',  '{"instagram":"","github":"","linkedin":"","twitter":"","youtube":"","behance":"","dribbble":"","whatsapp":""}'),
    ('coming_soon',   'false')
ON CONFLICT (key) DO NOTHING;


-- ─────────────────────────────────────────────────────────────────────────────
-- 9. NOTIFICATIONS (popups & announcements — projects, blogs, open source, etc.)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    title       TEXT        NOT NULL,
    message     TEXT        NOT NULL DEFAULT '',
    type        TEXT        NOT NULL DEFAULT 'custom',
    link        TEXT        DEFAULT '',
    image_url   TEXT        DEFAULT '',
    visible     BOOLEAN     DEFAULT TRUE,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_visible    ON notifications(visible);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_type       ON notifications(type);


-- ══════════════════════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY  (required — Supabase blocks all access without RLS)
-- ══════════════════════════════════════════════════════════════════════════════

ALTER TABLE works         ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects      ENABLE ROW LEVEL SECURITY;
ALTER TABLE inquiries     ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews       ENABLE ROW LEVEL SECURITY;
ALTER TABLE visits        ENABLE ROW LEVEL SECURITY;
ALTER TABLE ad_clicks     ENABLE ROW LEVEL SECURITY;
ALTER TABLE searches      ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings      ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;


-- ── Works: public can read visible; service role can do everything ────────────
CREATE POLICY "works_public_read"   ON works FOR SELECT USING (visible = TRUE);
CREATE POLICY "works_service_all"   ON works USING (auth.role() = 'service_role');

-- ── Projects: public can read visible; service role can do everything ─────────
CREATE POLICY "projects_public_read" ON projects FOR SELECT USING (visible = TRUE);
CREATE POLICY "projects_service_all" ON projects USING (auth.role() = 'service_role');

-- ── Inquiries: public can INSERT only; service role can do everything ─────────
CREATE POLICY "inquiries_public_insert" ON inquiries FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "inquiries_service_all"   ON inquiries USING (auth.role() = 'service_role');

-- ── Reviews: public can read approved; service role can do everything ─────────
CREATE POLICY "reviews_public_read" ON reviews FOR SELECT USING (approved = TRUE);
CREATE POLICY "reviews_service_all" ON reviews USING (auth.role() = 'service_role');

-- ── Visits: public can INSERT only; service role can do everything ────────────
CREATE POLICY "visits_public_insert" ON visits FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "visits_service_all"   ON visits USING (auth.role() = 'service_role');

-- ── Ad Clicks: public can INSERT only; service role can do everything ─────────
CREATE POLICY "ad_clicks_public_insert" ON ad_clicks FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "ad_clicks_service_all"   ON ad_clicks USING (auth.role() = 'service_role');

-- ── Searches: public can INSERT only; service role can do everything ──────────
CREATE POLICY "searches_public_insert" ON searches FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "searches_service_all"   ON searches USING (auth.role() = 'service_role');

-- ── Settings: public can SELECT (needed for footer social links); service role all
CREATE POLICY "settings_public_read" ON settings FOR SELECT USING (TRUE);
CREATE POLICY "settings_service_all" ON settings USING (auth.role() = 'service_role');

-- ── Notifications: public can SELECT visible; service role can do everything ─
CREATE POLICY "notifications_public_read" ON notifications FOR SELECT USING (visible = TRUE);
CREATE POLICY "notifications_service_all" ON notifications USING (auth.role() = 'service_role');


-- ══════════════════════════════════════════════════════════════════════════════
-- STORAGE BUCKET  (for project/work image uploads via admin panel)
-- Run this separately in Supabase → Storage → New Bucket if it doesn't exist:
--
--   Bucket name : project-photos
--   Public      : YES  (so image URLs are accessible without auth)
--
-- Or run this SQL:
-- ══════════════════════════════════════════════════════════════════════════════

INSERT INTO storage.buckets (id, name, public)
VALUES ('project-photos', 'project-photos', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "project_photos_public_read"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'project-photos');

CREATE POLICY "project_photos_service_upload"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'project-photos' AND auth.role() = 'service_role');

CREATE POLICY "project_photos_service_delete"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'project-photos' AND auth.role() = 'service_role');
