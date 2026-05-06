
-- Migration to add subdomain and SaaS status fields to academies table
ALTER TABLE academies ADD COLUMN IF NOT EXISTS academy_slug VARCHAR(255) UNIQUE;
ALTER TABLE academies ADD COLUMN IF NOT EXISTS custom_domain VARCHAR(255) UNIQUE;
ALTER TABLE academies ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'pending';
ALTER TABLE academies ADD COLUMN IF NOT EXISTS trial_expires_at TIMESTAMPTZ;

-- Backfill existing academies to approved if needed
-- For the default academy, set it to approved
UPDATE academies SET status = 'approved', subscription_status = 'active' 
WHERE id = '00000000-0000-0000-0000-000000000000';

-- For other academies, you might want to set them to pending
UPDATE academies SET status = 'approved', subscription_status = 'active'
WHERE status IS NULL;
