-- Add source column to visits table to store detected traffic source
-- Run this in Supabase SQL Editor

ALTER TABLE visits ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT '';

-- Index for fast grouping by source in analytics
CREATE INDEX IF NOT EXISTS idx_visits_source ON visits(source);
