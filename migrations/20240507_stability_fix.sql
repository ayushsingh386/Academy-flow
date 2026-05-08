-- Stability Fix Migration (Updated)
-- Resolves RLS issues and adds missing tables

-- 1. Fix get_user_academy_id to be robust across all JWT formats
CREATE OR REPLACE FUNCTION get_user_academy_id()
RETURNS UUID AS $$
  SELECT COALESCE(
    (auth.jwt() -> 'user_metadata' ->> 'academy_id')::uuid,
    (auth.jwt() -> 'app_metadata' ->> 'academy_id')::uuid,
    (auth.jwt() ->> 'academy_id')::uuid,
    (auth.jwt() -> 'user_metadata' ->> 'academyId')::uuid,
    (auth.jwt() -> 'app_metadata' ->> 'academyId')::uuid,
    '00000000-0000-0000-0000-000000000000'::uuid
  );
$$ LANGUAGE sql STABLE;

-- 2. Create missing follow_ups table
CREATE TABLE IF NOT EXISTS follow_ups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
    reminder_type TEXT DEFAULT 'whatsapp',
    status TEXT DEFAULT 'pending', -- pending, sent, skipped, failed, overdue
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Consolidate Activity Tables
-- Code uses 'lead_activities', some migrations used 'lead_activity_log'
-- We will ensure 'lead_activities' exists and is the primary one.
CREATE TABLE IF NOT EXISTS lead_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    activity_type TEXT NOT NULL,
    content TEXT,
    created_by UUID, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Enable RLS and add unified policies
ALTER TABLE follow_ups ENABLE ROW LEVEL SECURITY;
ALTER TABLE lead_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_logs ENABLE ROW LEVEL SECURITY;

-- Drop and recreate policies to ensure they use the fixed get_user_academy_id()
DO $$ 
DECLARE
    t text;
BEGIN
    FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('follow_ups', 'lead_activities', 'automation_rules', 'whatsapp_templates', 'whatsapp_logs', 'leads', 'coaches', 'students', 'batches')
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I_tenant_isolation ON %I', t, t);
        EXECUTE format('CREATE POLICY %I_tenant_isolation ON %I FOR ALL USING (academy_id = get_user_academy_id())', t, t);
        
        -- Add service role bypass
        EXECUTE format('DROP POLICY IF EXISTS %I_service_role ON %I', t, t);
        EXECUTE format('CREATE POLICY %I_service_role ON %I FOR ALL TO service_role USING (true) WITH CHECK (true)', t, t);
    END LOOP;
END $$;

-- 5. Add triggers
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_follow_ups_updated_at ON follow_ups;
CREATE TRIGGER update_follow_ups_updated_at BEFORE UPDATE ON follow_ups FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

