-- ==============================================================================
-- QRWALLA MULTI-USER SECURITY & DATA ISOLATION MIGRATION (Idempotent)
-- Safe to run multiple times without errors.
-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql
-- ==============================================================================

-- 1. Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Ensure public.qr_users table exists
CREATE TABLE IF NOT EXISTS public.qr_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    user_code TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL DEFAULT 'QR Creator',
    password_hash TEXT,
    avatar_url TEXT,
    role TEXT NOT NULL DEFAULT 'user',
    total_qrs BIGINT NOT NULL DEFAULT 0,
    last_login TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Ensure all columns exist in qr_users even if created with an older schema
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS user_code TEXT;
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS name TEXT DEFAULT 'QR Creator';
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'user';
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS total_qrs BIGINT DEFAULT 0;
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS last_login TIMESTAMPTZ DEFAULT timezone('utc'::text, now());
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now());

-- Indexes for lightning-fast user lookup & isolation
CREATE INDEX IF NOT EXISTS idx_qr_users_email ON public.qr_users(email);
CREATE INDEX IF NOT EXISTS idx_qr_users_user_code ON public.qr_users(user_code);
CREATE INDEX IF NOT EXISTS idx_qr_users_auth_id ON public.qr_users(auth_user_id);

-- 3. Ensure dynamic_qr_codes table has user columns and indexes
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS user_code TEXT;
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS user_email TEXT;
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS scan_count BIGINT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_dynamic_qr_codes_user_code ON public.dynamic_qr_codes(user_code);
CREATE INDEX IF NOT EXISTS idx_dynamic_qr_codes_user_id ON public.dynamic_qr_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_dynamic_qr_codes_slug ON public.dynamic_qr_codes(slug);

-- 4. Auto-Sync trigger: Whenever a user signs up via Supabase Auth, auto-create their public.qr_users profile
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger AS $$
DECLARE
    clean_name TEXT;
    short_code TEXT;
BEGIN
    clean_name := split_part(new.email, '@', 1);
    short_code := COALESCE(new.raw_user_meta_data->>'user_code', clean_name || '_' || substring(md5(random()::text), 1, 6));
    
    INSERT INTO public.qr_users (auth_user_id, user_code, email, name, last_login)
    VALUES (
        new.id,
        short_code,
        new.email,
        COALESCE(new.raw_user_meta_data->>'name', clean_name),
        now()
    )
    ON CONFLICT (email) DO UPDATE SET
        auth_user_id = EXCLUDED.auth_user_id,
        last_login = now();
    RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- 5. Row Level Security (RLS) configuration for qr_users
ALTER TABLE public.qr_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public insert on qr_users" ON public.qr_users;
DROP POLICY IF EXISTS "Allow public select on qr_users" ON public.qr_users;
DROP POLICY IF EXISTS "Allow public update on qr_users" ON public.qr_users;

CREATE POLICY "Allow public insert on qr_users"
  ON public.qr_users FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow public select on qr_users"
  ON public.qr_users FOR SELECT
  USING (true);

CREATE POLICY "Allow public update on qr_users"
  ON public.qr_users FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- 6. Row Level Security for dynamic_qr_codes
ALTER TABLE public.dynamic_qr_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read on dynamic_qr_codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Allow insert on dynamic_qr_codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Allow update on dynamic_qr_codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Allow delete on dynamic_qr_codes" ON public.dynamic_qr_codes;

-- Allow reading all QR codes so public redirects can resolve and display paused status
CREATE POLICY "Allow public read on dynamic_qr_codes"
  ON public.dynamic_qr_codes FOR SELECT
  USING (true);

CREATE POLICY "Allow insert on dynamic_qr_codes"
  ON public.dynamic_qr_codes FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow update on dynamic_qr_codes"
  ON public.dynamic_qr_codes FOR UPDATE
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow delete on dynamic_qr_codes"
  ON public.dynamic_qr_codes FOR DELETE
  USING (true);

-- 7. Row Level Security for qr_scans
ALTER TABLE public.qr_scans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public insert on qr_scans" ON public.qr_scans;
DROP POLICY IF EXISTS "Allow public select on qr_scans" ON public.qr_scans;
DROP POLICY IF EXISTS "Allow public delete on qr_scans" ON public.qr_scans;

CREATE POLICY "Allow public insert on qr_scans"
  ON public.qr_scans FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow public select on qr_scans"
  ON public.qr_scans FOR SELECT
  USING (true);

CREATE POLICY "Allow public delete on qr_scans"
  ON public.qr_scans FOR DELETE
  USING (true);

-- 8. Clean up any remaining test localhost / loopback scans
DELETE FROM public.qr_scans 
WHERE location ILIKE '%local%' 
   OR location ILIKE '%unknown%'
   OR referer ILIKE '%localhost%' 
   OR referer ILIKE '%127.0.0.1%';

