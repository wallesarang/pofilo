-- Run this in your Supabase SQL Editor to create the Tharoo Visitors table
CREATE TABLE IF NOT EXISTS public.tharoo_visitors (
  id BIGSERIAL PRIMARY KEY,
  page TEXT NOT NULL DEFAULT '/',
  source TEXT NOT NULL DEFAULT 'Direct',
  referrer TEXT DEFAULT 'Direct / App Visit',
  city TEXT,
  region TEXT,
  country TEXT,
  ip TEXT,
  device TEXT,
  platform TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tharoo_visitors_created_at
  ON public.tharoo_visitors (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_tharoo_visitors_source
  ON public.tharoo_visitors (source);

CREATE INDEX IF NOT EXISTS idx_tharoo_visitors_country
  ON public.tharoo_visitors (country);
