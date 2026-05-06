-- Lead Automation System Migration
-- Created: 2024-05-06

-- 1. Update Leads Table
ALTER TABLE leads 
ADD COLUMN IF NOT EXISTS last_interaction_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
ADD COLUMN IF NOT EXISTS assigned_sales_id UUID REFERENCES coaches(id),
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- 2. Create Automation Rules Table
CREATE TABLE IF NOT EXISTS automation_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    trigger_event TEXT NOT NULL, -- lead_created, stage_changed, no_response_24h, demo_scheduled, demo_completed
    condition JSONB DEFAULT '{}'::jsonb,
    action_type TEXT NOT NULL, -- assign_sales, send_whatsapp, create_task, mark_next_action
    action_config JSONB DEFAULT '{}'::jsonb,
    delay_minutes INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Create Lead Activity Log Table
CREATE TABLE IF NOT EXISTS lead_activity_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    description TEXT,
    performed_by UUID REFERENCES coaches(id),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Create Automation Logs Table
CREATE TABLE IF NOT EXISTS automation_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    rule_id UUID REFERENCES automation_rules(id) ON DELETE SET NULL,
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    status TEXT NOT NULL, -- success, failed
    message TEXT,
    executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS for new tables
ALTER TABLE automation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE lead_activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation_logs ENABLE ROW LEVEL SECURITY;

-- Create basic RLS policies (Tenant Isolation)
CREATE POLICY "Tenant isolation for automation_rules" ON automation_rules
    FOR ALL USING (academy_id = (auth.jwt() -> 'app_metadata' ->> 'academy_id')::uuid);

CREATE POLICY "Tenant isolation for lead_activity_log" ON lead_activity_log
    FOR ALL USING (academy_id = (auth.jwt() -> 'app_metadata' ->> 'academy_id')::uuid);

CREATE POLICY "Tenant isolation for automation_logs" ON automation_logs
    FOR ALL USING (academy_id = (auth.jwt() -> 'app_metadata' ->> 'academy_id')::uuid);

-- Indices for performance
CREATE INDEX IF NOT EXISTS idx_leads_academy_id ON leads(academy_id);
CREATE INDEX IF NOT EXISTS idx_automation_rules_trigger ON automation_rules(trigger_event) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_lead_activity_lead_id ON lead_activity_log(lead_id);
