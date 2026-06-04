-- Add Calendly columns to academies, coaches, staff and demos

-- 1. Add global settings column to academies
ALTER TABLE academies 
ADD COLUMN IF NOT EXISTS calendly_org_url VARCHAR(255);

-- 2. Add personal scheduling link column to coaches and staff
ALTER TABLE coaches 
ADD COLUMN IF NOT EXISTS calendly_link VARCHAR(255);

ALTER TABLE staff 
ADD COLUMN IF NOT EXISTS calendly_link VARCHAR(255);

-- 3. Add mapping identifiers to demos table for syncing webhooks
ALTER TABLE demos
ADD COLUMN IF NOT EXISTS calendly_event_uuid VARCHAR(255),
ADD COLUMN IF NOT EXISTS calendly_invitee_uuid VARCHAR(255);
