-- Add email and parent_id for reply functionality in comments
ALTER TABLE comments ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE comments ADD COLUMN IF NOT EXISTS parent_id UUID REFERENCES comments(id) ON DELETE CASCADE;
ALTER TABLE comments ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT false;
