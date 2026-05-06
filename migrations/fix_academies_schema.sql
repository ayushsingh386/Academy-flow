
-- Comprehensive migration to fix academies table schema
-- 1. Ensure all columns exist with correct names and types
ALTER TABLE academies ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE;
ALTER TABLE academies ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'pending';
ALTER TABLE academies ADD COLUMN IF NOT EXISTS subscription_status VARCHAR(50) DEFAULT 'none';
ALTER TABLE academies ADD COLUMN IF NOT EXISTS trial_expires_at TIMESTAMPTZ;
ALTER TABLE academies ADD COLUMN IF NOT EXISTS primary_color TEXT DEFAULT '#3b82f6';
ALTER TABLE academies ADD COLUMN IF NOT EXISTS secondary_color TEXT DEFAULT '#1e293b';
ALTER TABLE academies ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'UTC';
ALTER TABLE academies ADD COLUMN IF NOT EXISTS date_format TEXT DEFAULT 'DD/MM/YYYY';
ALTER TABLE academies ADD COLUMN IF NOT EXISTS notification_prefs JSONB DEFAULT '{"email": true, "whatsapp": true, "sms": false}';
ALTER TABLE academies ADD COLUMN IF NOT EXISTS branding_settings JSONB DEFAULT '{"logo_dashboard": null, "favicon": null}';
ALTER TABLE academies ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE academies ADD COLUMN IF NOT EXISTS owner_user_id UUID;

-- 2. Handle the 'academy_slug' vs 'slug' discrepancy
-- If 'academy_slug' exists and 'slug' is null, copy the data
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='academies' AND column_name='academy_slug') THEN
        UPDATE academies SET slug = academy_slug WHERE slug IS NULL;
    END IF;
END $$;

-- 3. Backfill default academy
UPDATE academies 
SET 
    status = 'approved', 
    subscription_status = 'active',
    slug = 'imperial'
WHERE id = '00000000-0000-0000-0000-000000000000';

-- 4. Ensure existing academies are not blocked
UPDATE academies SET status = 'approved' WHERE status IS NULL OR status = 'pending';
UPDATE academies SET subscription_status = 'active' WHERE subscription_status IS NULL OR subscription_status = 'none';

-- 5. Create login_activity table if it doesn't exist
CREATE TABLE IF NOT EXISTS login_activity (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    ip_address TEXT,
    event_type TEXT DEFAULT 'LOGIN',
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_login_activity_academy ON login_activity(academy_id);
