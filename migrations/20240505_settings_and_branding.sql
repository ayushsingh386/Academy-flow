-- Migration: Add comprehensive settings to academies table
ALTER TABLE academies 
ADD COLUMN IF NOT EXISTS primary_color TEXT DEFAULT '#3b82f6',
ADD COLUMN IF NOT EXISTS secondary_color TEXT DEFAULT '#1e293b',
ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'UTC',
ADD COLUMN IF NOT EXISTS date_format TEXT DEFAULT 'DD/MM/YYYY',
ADD COLUMN IF NOT EXISTS notification_prefs JSONB DEFAULT '{"email": true, "whatsapp": true, "sms": false}',
ADD COLUMN IF NOT EXISTS branding_settings JSONB DEFAULT '{"logo_dashboard": null, "favicon": null}',
ADD COLUMN IF NOT EXISTS description TEXT,
ADD COLUMN IF NOT EXISTS academy_address TEXT,
ADD COLUMN IF NOT EXISTS academy_website TEXT,
ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE;

-- Table for Login Activity (Security)
CREATE TABLE IF NOT EXISTS login_activity (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    ip_address TEXT,
    user_agent TEXT,
    login_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_login_activity_academy ON login_activity(academy_id);
CREATE INDEX IF NOT EXISTS idx_login_activity_user ON login_activity(user_id);
