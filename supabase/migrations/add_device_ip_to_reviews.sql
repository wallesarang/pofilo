-- ══════════════════════════════════════════════════════════════════════════════
-- Migration: Add IP, Device ID, and User Agent to Reviews table for rate-limiting
-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql
-- ══════════════════════════════════════════════════════════════════════════════

-- 1. Add rate-limiting & device identification columns to reviews table
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS ip TEXT DEFAULT '';
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS device_id TEXT DEFAULT '';
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS user_agent TEXT DEFAULT '';

-- 2. Create indexes for high-speed device & IP lookup
CREATE INDEX IF NOT EXISTS idx_reviews_ip ON reviews(ip);
CREATE INDEX IF NOT EXISTS idx_reviews_device_id ON reviews(device_id);

-- 3. Ensure Row Level Security allows public reviews insertion (if RLS is enabled)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'reviews' AND policyname = 'reviews_public_insert'
  ) THEN
    CREATE POLICY "reviews_public_insert" ON reviews
    FOR INSERT WITH CHECK (TRUE);
  END IF;
END $$;

