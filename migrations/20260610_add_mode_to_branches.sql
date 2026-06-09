-- Add mode column to branches table
ALTER TABLE branches 
ADD COLUMN IF NOT EXISTS mode VARCHAR(50) DEFAULT 'offline' CHECK (mode IN ('offline', 'online', 'hybrid'));
