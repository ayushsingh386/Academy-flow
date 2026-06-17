-- Migration: Add schedule_description to batches table
ALTER TABLE batches ADD COLUMN IF NOT EXISTS schedule_description TEXT;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
