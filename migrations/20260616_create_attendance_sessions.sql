-- Create attendance_sessions table
CREATE TABLE IF NOT EXISTS attendance_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    batch_id UUID REFERENCES batches(id) ON DELETE CASCADE,
    coach_id UUID REFERENCES coaches(id) ON DELETE SET NULL,
    topic TEXT,
    session_pin VARCHAR(6),
    is_active BOOLEAN DEFAULT TRUE,
    status VARCHAR(50) DEFAULT 'PENDING', -- 'PENDING', 'COMPLETED', etc.
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE,
    ended_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create session_checkins table
CREATE TABLE IF NOT EXISTS session_checkins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    checked_in_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    method VARCHAR(20) DEFAULT 'manual', -- 'pin', 'manual'
    display_name VARCHAR(100),
    phone_provided VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(session_id, student_id)
);

-- Enable RLS
ALTER TABLE attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_checkins ENABLE ROW LEVEL SECURITY;

-- Tenant Isolation Policies
DROP POLICY IF EXISTS attendance_sessions_tenant_isolation ON attendance_sessions;
CREATE POLICY attendance_sessions_tenant_isolation ON attendance_sessions 
    FOR ALL USING (academy_id = get_user_academy_id());

DROP POLICY IF EXISTS attendance_sessions_service_role ON attendance_sessions;
CREATE POLICY attendance_sessions_service_role ON attendance_sessions 
    FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS session_checkins_tenant_isolation ON session_checkins;
CREATE POLICY session_checkins_tenant_isolation ON session_checkins 
    FOR ALL USING (academy_id = get_user_academy_id());

DROP POLICY IF EXISTS session_checkins_service_role ON session_checkins;
CREATE POLICY session_checkins_service_role ON session_checkins 
    FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Triggers for updated_at
DROP TRIGGER IF EXISTS update_attendance_sessions_updated_at ON attendance_sessions;
CREATE TRIGGER update_attendance_sessions_updated_at 
    BEFORE UPDATE ON attendance_sessions 
    FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Reload schema cache
NOTIFY pgrst, 'reload schema';
