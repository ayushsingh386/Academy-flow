-- WhatsApp Reminder System Schema
-- Adds support for templates, logging, and delivery queue

-- 1. WhatsApp Templates
CREATE TABLE IF NOT EXISTS whatsapp_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    trigger_event TEXT NOT NULL, -- e.g. 'lead_created', 'demo_scheduled', 'payment_due'
    message_body TEXT NOT NULL, -- e.g. "Hi {{student_name}}, your demo is at {{demo_time}}"
    language_code TEXT DEFAULT 'en',
    meta_template_name TEXT, -- Optional: Name of approved template in Meta Dashboard
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(academy_id, trigger_event)
);

-- 2. WhatsApp Logs
CREATE TABLE IF NOT EXISTS whatsapp_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
    student_id UUID REFERENCES students(id) ON DELETE SET NULL,
    recipient_phone TEXT NOT NULL,
    message_type TEXT NOT NULL, -- 'DIRECT' or 'TEMPLATE'
    content TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'sent', -- 'sent', 'delivered', 'read', 'failed'
    meta_message_id TEXT, -- Response ID from Meta API
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. WhatsApp Queue (for retries and delayed messages)
CREATE TABLE IF NOT EXISTS whatsapp_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
    student_id UUID REFERENCES students(id) ON DELETE SET NULL,
    recipient_phone TEXT NOT NULL,
    message_type TEXT NOT NULL,
    content TEXT,
    variables JSONB, -- For template injection
    scheduled_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'failed'
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    last_error TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Enable RLS
ALTER TABLE whatsapp_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_queue ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies (Academy Isolation)
CREATE POLICY "Users can only see their academy's templates" ON whatsapp_templates
    FOR ALL USING (academy_id = (auth.jwt() ->> 'academy_id')::uuid);

CREATE POLICY "Users can only see their academy's logs" ON whatsapp_logs
    FOR ALL USING (academy_id = (auth.jwt() ->> 'academy_id')::uuid);

CREATE POLICY "Users can only see their academy's queue" ON whatsapp_queue
    FOR ALL USING (academy_id = (auth.jwt() ->> 'academy_id')::uuid);

-- 6. Indexes for performance
CREATE INDEX idx_whatsapp_templates_academy ON whatsapp_templates(academy_id);
CREATE INDEX idx_whatsapp_logs_academy ON whatsapp_logs(academy_id);
CREATE INDEX idx_whatsapp_logs_created ON whatsapp_logs(created_at DESC);
CREATE INDEX idx_whatsapp_queue_status_scheduled ON whatsapp_queue(status, scheduled_at);
