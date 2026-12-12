-- Add views column to blogs table
ALTER TABLE blogs ADD COLUMN IF NOT EXISTS views INT DEFAULT 0;
