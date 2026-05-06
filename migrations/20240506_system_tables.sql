
-- Create system settings table for platform configuration
CREATE TABLE IF NOT EXISTS system_settings (
    id UUID PRIMARY KEY DEFAULT '00000000-0000-0000-0000-000000000000',
    platform_name TEXT DEFAULT 'AcademyFlow',
    maintenance_mode BOOLEAN DEFAULT FALSE,
    allow_signups BOOLEAN DEFAULT TRUE,
    trial_days INTEGER DEFAULT 14,
    support_email TEXT DEFAULT 'support@academyflow.com',
    platform_fee_percent NUMERIC DEFAULT 5.0,
    currency TEXT DEFAULT 'INR',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_by UUID REFERENCES auth.users(id)
);

-- Insert initial settings if not exists
INSERT INTO system_settings (id)
VALUES ('00000000-0000-0000-0000-000000000000')
ON CONFLICT (id) DO NOTHING;

-- Create audit logs table if missing
CREATE TABLE IF NOT EXISTS system_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    action TEXT NOT NULL,
    module TEXT NOT NULL,
    admin_id UUID REFERENCES auth.users(id),
    target_id TEXT,
    details JSONB,
    ip_address TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON system_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_module ON system_audit_logs(module);
