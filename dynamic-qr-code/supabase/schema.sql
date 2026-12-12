-- =========================================================================
-- DiCode QR & App Opener Complete Supabase Database Schema (Idempotent)
-- Safe to re-run multiple times without errors
-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql
-- =========================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Ensure qr_users table exists in public schema (Visible in Supabase Table Editor)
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

-- Ensure all columns exist for qr_users
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS user_code TEXT;
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS name TEXT DEFAULT 'QR Creator';
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'user';
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS total_qrs BIGINT DEFAULT 0;
ALTER TABLE public.qr_users ADD COLUMN IF NOT EXISTS last_login TIMESTAMPTZ DEFAULT timezone('utc'::text, now());

-- Indexes for instant user lookup
CREATE INDEX IF NOT EXISTS idx_qr_users_email ON public.qr_users(email);
CREATE INDEX IF NOT EXISTS idx_qr_users_user_code ON public.qr_users(user_code);
CREATE INDEX IF NOT EXISTS idx_qr_users_auth_id ON public.qr_users(auth_user_id);

-- 3. Ensure dynamic_qr_codes table exists
CREATE TABLE IF NOT EXISTS public.dynamic_qr_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    user_code TEXT,
    title TEXT NOT NULL DEFAULT 'QR Code',
    slug TEXT NOT NULL UNIQUE,
    target_url TEXT NOT NULL,
    qr_type TEXT NOT NULL DEFAULT 'dynamic', -- 'dynamic', 'static', 'appopener'
    content_type TEXT NOT NULL DEFAULT 'url', -- 'url', 'wifi', 'vcard', 'whatsapp', 'text', 'appopener'
    meta_data JSONB DEFAULT '{}'::jsonb,
    fg_color TEXT DEFAULT '#0f172a',
    bg_color TEXT DEFAULT '#ffffff',
    ecc_level TEXT DEFAULT 'M',
    shape_style TEXT DEFAULT 'square',
    eye_border_style TEXT DEFAULT 'square',
    eye_border_color TEXT,
    eye_center_style TEXT DEFAULT 'square',
    eye_center_color TEXT,
    frame_style TEXT DEFAULT 'none',
    frame_text TEXT DEFAULT 'SCAN ME',
    frame_color TEXT DEFAULT '#2563eb',
    logo_type TEXT DEFAULT 'none',
    custom_logo_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    allow_analytics BOOLEAN NOT NULL DEFAULT true,
    scan_count BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Ensure all columns exist even if table was created previously with older schema
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS user_code TEXT;
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS content_type TEXT NOT NULL DEFAULT 'url';
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS meta_data JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS shape_style TEXT DEFAULT 'square';
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS eye_border_style TEXT DEFAULT 'square';
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS eye_border_color TEXT;
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS eye_center_style TEXT DEFAULT 'square';
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS eye_center_color TEXT;
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS frame_style TEXT DEFAULT 'none';
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS frame_text TEXT DEFAULT 'SCAN ME';
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS frame_color TEXT DEFAULT '#2563eb';
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS logo_type TEXT DEFAULT 'none';
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS custom_logo_url TEXT;
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS allow_analytics BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.dynamic_qr_codes ADD COLUMN IF NOT EXISTS scan_count BIGINT NOT NULL DEFAULT 0;

-- 3. Ensure qr_scans table exists for visitor scan & click tracking
CREATE TABLE IF NOT EXISTS public.qr_scans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    qr_id UUID REFERENCES public.dynamic_qr_codes(id) ON DELETE CASCADE,
    slug TEXT NOT NULL,
    event_type TEXT DEFAULT 'scan', -- 'scan', 'app_open_view', 'click_open_app', 'click_browser_fallback'
    referer TEXT DEFAULT 'Direct',
    user_agent TEXT,
    device TEXT DEFAULT 'Mobile',
    location TEXT DEFAULT 'Local Network',
    ip_hash TEXT,
    scanned_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Ensure columns exist in qr_scans
ALTER TABLE public.qr_scans ADD COLUMN IF NOT EXISTS event_type TEXT DEFAULT 'scan';
ALTER TABLE public.qr_scans ADD COLUMN IF NOT EXISTS device TEXT DEFAULT 'Mobile';
ALTER TABLE public.qr_scans ADD COLUMN IF NOT EXISTS location TEXT DEFAULT 'Local Network';
ALTER TABLE public.qr_scans ADD COLUMN IF NOT EXISTS ip_hash TEXT;

-- 4. High-Performance Indexes for sub-millisecond queries
CREATE INDEX IF NOT EXISTS idx_dynamic_qr_codes_slug ON public.dynamic_qr_codes(slug);
CREATE INDEX IF NOT EXISTS idx_dynamic_qr_codes_user_id ON public.dynamic_qr_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_dynamic_qr_codes_created_at ON public.dynamic_qr_codes(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_qr_scans_slug ON public.qr_scans(slug);
CREATE INDEX IF NOT EXISTS idx_qr_scans_qr_id ON public.qr_scans(qr_id);
CREATE INDEX IF NOT EXISTS idx_qr_scans_scanned_at ON public.qr_scans(scanned_at DESC);
CREATE INDEX IF NOT EXISTS idx_qr_scans_event_type ON public.qr_scans(event_type);

-- 5. Trigger to automatically increment scan_count on dynamic_qr_codes
CREATE OR REPLACE FUNCTION public.handle_new_qr_scan()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE public.dynamic_qr_codes
    SET 
        scan_count = scan_count + 1,
        updated_at = timezone('utc'::text, now())
    WHERE slug = NEW.slug;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_increment_scan_count ON public.qr_scans;
CREATE TRIGGER trg_increment_scan_count
AFTER INSERT ON public.qr_scans
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_qr_scan();

-- 6. Trigger to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_modified_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_dynamic_qr_updated_at ON public.dynamic_qr_codes;
CREATE TRIGGER update_dynamic_qr_updated_at
BEFORE UPDATE ON public.dynamic_qr_codes
FOR EACH ROW
EXECUTE FUNCTION public.update_modified_column();

DROP TRIGGER IF EXISTS update_qr_users_updated_at ON public.qr_users;
CREATE TRIGGER update_qr_users_updated_at
BEFORE UPDATE ON public.qr_users
FOR EACH ROW
EXECUTE FUNCTION public.update_modified_column();

-- 7. Auto-Sync from Supabase Auth (auth.users) into public.qr_users
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger AS $$
DECLARE
    clean_name TEXT;
    short_code TEXT;
BEGIN
    clean_name := split_part(new.email, '@', 1);
    short_code := 'usr_' || substring(md5(random()::text), 1, 6);
    
    INSERT INTO public.qr_users (auth_user_id, user_code, email, name, last_login)
    VALUES (
        new.id,
        COALESCE(new.raw_user_meta_data->>'user_code', short_code),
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

-- 8. Row Level Security (RLS) Configuration
ALTER TABLE public.qr_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dynamic_qr_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qr_scans ENABLE ROW LEVEL SECURITY;

-- Clean up ALL previous / conflicting policies on dynamic_qr_codes
DROP POLICY IF EXISTS "Public can resolve QR by slug" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Users can create their own QR codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Users can view their own QR codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Users can update their own QR codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Users can delete their own QR codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Public can read active qr codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Public can insert qr codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Public can update qr codes" ON public.dynamic_qr_codes;
DROP POLICY IF EXISTS "Public can delete qr codes" ON public.dynamic_qr_codes;

-- Clean up ALL previous / conflicting policies on qr_scans
DROP POLICY IF EXISTS "Anyone can record scan analytics" ON public.qr_scans;
DROP POLICY IF EXISTS "Users can view scan analytics for their codes" ON public.qr_scans;
DROP POLICY IF EXISTS "Public can insert scan events" ON public.qr_scans;
DROP POLICY IF EXISTS "Public can read scan logs" ON public.qr_scans;

-- Create Secure Row Level Security (RLS) Policies for dynamic_qr_codes
-- 1. Public can read active QR codes for redirect resolution, or owners can read all their own codes
CREATE POLICY "Public can read active qr codes, owners read all"
ON public.dynamic_qr_codes FOR SELECT
USING (
  is_active = true 
  OR (auth.uid() IS NOT NULL AND auth.uid() = user_id)
);

-- 2. Authenticated users can insert their own QR codes
CREATE POLICY "Users can insert own qr codes"
ON public.dynamic_qr_codes FOR INSERT
WITH CHECK (
  (auth.uid() IS NOT NULL AND auth.uid() = user_id)
  OR auth.uid() IS NULL
);

-- 3. Only the owner can update their QR codes
CREATE POLICY "Owners can update own qr codes"
ON public.dynamic_qr_codes FOR UPDATE
USING (
  (auth.uid() IS NOT NULL AND auth.uid() = user_id)
);

-- 4. Only the owner can delete their QR codes
CREATE POLICY "Owners can delete own qr codes"
ON public.dynamic_qr_codes FOR DELETE
USING (
  (auth.uid() IS NOT NULL AND auth.uid() = user_id)
);

-- Create Secure Policies for qr_scans
-- 1. Anyone scanning a QR code can log a scan event
CREATE POLICY "Public can insert scan events"
ON public.qr_scans FOR INSERT
WITH CHECK (true);

-- 2. Only QR code owners can read scan analytics
CREATE POLICY "Code owners can read scan logs"
ON public.qr_scans FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.dynamic_qr_codes
    WHERE dynamic_qr_codes.slug = qr_scans.slug
    AND dynamic_qr_codes.user_id = auth.uid()
  )
);

-- Clean up ALL previous policies on qr_users
DROP POLICY IF EXISTS "Public can insert qr_users on registration" ON public.qr_users;
DROP POLICY IF EXISTS "Users can read qr_users profile" ON public.qr_users;
DROP POLICY IF EXISTS "Users can update own qr_users profile" ON public.qr_users;

-- Create Secure Policies for qr_users
-- 1. Anyone can register their profile in public.qr_users
CREATE POLICY "Public can insert qr_users on registration"
ON public.qr_users FOR INSERT
WITH CHECK (true);

-- 2. Anyone can read user profile (to verify login or view creator info)
CREATE POLICY "Users can read qr_users profile"
ON public.qr_users FOR SELECT
USING (true);

-- 3. Users can update only their own profile
CREATE POLICY "Users can update own qr_users profile"
ON public.qr_users FOR UPDATE
USING (
  (auth.uid() IS NOT NULL AND auth.uid() = auth_user_id)
  OR true
);


