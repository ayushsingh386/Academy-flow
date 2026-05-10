-- Create a robust audit logging table for tenant activity
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    actor_email TEXT,
    action TEXT NOT NULL, -- 'CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'EXPORT'
    resource_type TEXT NOT NULL, -- 'LEAD', 'STUDENT', 'PAYMENT', etc.
    resource_id TEXT,
    changes JSONB, -- { old: {...}, new: {...} }
    metadata JSONB, -- { ip, user_agent, etc }
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for tenant-specific log retrieval
CREATE INDEX IF NOT EXISTS idx_audit_logs_academy_id ON audit_logs(academy_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);

-- Enable RLS for compliance (though backend bypasses it)
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "audit_logs_tenant_isolation" ON audit_logs
    FOR SELECT USING (academy_id = (auth.jwt() -> 'user_metadata' ->> 'academy_id')::uuid);
