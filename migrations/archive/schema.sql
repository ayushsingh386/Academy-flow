-- Enable necessary PostgreSQL extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create Enums for Storing Statuses safely
CREATE TYPE lead_stage AS ENUM ('NEW', 'CONTACTED', 'DEMO_SCHEDULED', 'DEMO_COMPLETED', 'CONVERTED', 'LOST');
CREATE TYPE payment_status AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'REFUNDED', 'OVERDUE');
CREATE TYPE attendance_status AS ENUM ('PRESENT', 'ABSENT', 'EXCUSED');
CREATE TYPE demo_status AS ENUM ('SCHEDULED', 'COMPLETED', 'CANCELLED', 'MISSED');
CREATE TYPE template_type AS ENUM ('NEW_LEAD', 'DEMO_REMINDER', 'PAYMENT_REMINDER');

-- ==========================================
-- TABLES
-- ==========================================

CREATE TABLE academies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_name VARCHAR(255) NOT NULL,
    logo_url TEXT,
    contact_number VARCHAR(50),
    subscription_plan VARCHAR(50) DEFAULT 'FREE', -- 'FREE', 'PRO', 'ENTERPRISE'
    whatsapp_sent_this_month INT DEFAULT 0,
    academy_address TEXT,
    academy_website VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE coaches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(50),
    experience_years INT DEFAULT 0,
    specialization VARCHAR(255),
    username VARCHAR(255) UNIQUE,
    is_frozen BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE leads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE SET NULL,
    parent_name VARCHAR(255) NOT NULL,
    student_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    email VARCHAR(255),
    stage lead_stage DEFAULT 'NEW',
    source VARCHAR(100),
    assigned_coach_id UUID REFERENCES coaches(id) ON DELETE SET NULL,
    last_contacted_at TIMESTAMPTZ,
    next_follow_up_at TIMESTAMPTZ,
    follow_up_note TEXT,
    follow_up_status VARCHAR(20) DEFAULT 'on_time', -- 'on_time', 'missed'
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    lead_status VARCHAR(20) DEFAULT 'active' -- 'active', 'inactive', 'cold'
);

CREATE TABLE lead_activities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    activity_type VARCHAR(50) NOT NULL, -- 'NOTE', 'CALL', 'STAGE_CHANGE', 'EMAIL', etc.
    content TEXT,
    created_by UUID, -- Can be linked to auth.users if needed
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE demos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    coach_id UUID NOT NULL REFERENCES coaches(id) ON DELETE CASCADE,
    demo_time TIMESTAMPTZ NOT NULL,
    demo_link TEXT,
    status demo_status DEFAULT 'SCHEDULED',
    reminder_sent BOOLEAN DEFAULT FALSE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE batches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    level VARCHAR(50),
    time_slot VARCHAR(100),
    capacity INT DEFAULT 10,
    coach_id UUID REFERENCES coaches(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    age INT,
    gender VARCHAR(20),
    address TEXT,
    contact_number VARCHAR(50),
    rating INT DEFAULT 0,
    level VARCHAR(50),
    batch_id UUID REFERENCES batches(id) ON DELETE SET NULL,
    coach_id UUID REFERENCES coaches(id) ON DELETE SET NULL,
    lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
    parent_name VARCHAR(255),
    phone VARCHAR(50),
    email VARCHAR(255),
    total_sessions INT DEFAULT 0,
    sessions_used INT DEFAULT 0,
    fide_title VARCHAR(50),
    lichess_username VARCHAR(100),
    chess_com_username VARCHAR(100),
    completed_topics JSONB DEFAULT '[]',
    parent_pin VARCHAR(6),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    batch_id UUID NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    status attendance_status DEFAULT 'PRESENT',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(academy_id, batch_id, student_id, date)
);

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    amount NUMERIC(10, 2) NOT NULL,
    due_date DATE NOT NULL,
    payment_date TIMESTAMPTZ,
    status payment_status DEFAULT 'PENDING',
    reference_id VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE performance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    coach_id UUID NOT NULL REFERENCES coaches(id) ON DELETE CASCADE,
    assessment_date DATE NOT NULL,
    rating INT CHECK (rating >= 1 AND rating <= 5),
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE message_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    type template_type NOT NULL,
    message_body TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(academy_id, type)
);

CREATE TABLE alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL, -- 'MISSED_FOLLOWUP', 'PAYMENT_OVERDUE', etc.
    severity VARCHAR(20) DEFAULT 'MEDIUM', -- 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'
    content TEXT NOT NULL,
    linked_id UUID, -- ID for the lead, student, or payment record
    is_resolved BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    due_date TIMESTAMPTZ NOT NULL,
    lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
    assigned_to UUID, -- Link to coaches or auth.users
    is_completed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- AUTOMATIC TIMESTAMPS (updated_at)
-- ==========================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_coaches_updated_at BEFORE UPDATE ON coaches FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_leads_updated_at BEFORE UPDATE ON leads FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_demos_updated_at BEFORE UPDATE ON demos FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_batches_updated_at BEFORE UPDATE ON batches FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_students_updated_at BEFORE UPDATE ON students FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_attendance_updated_at BEFORE UPDATE ON attendance FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_performance_updated_at BEFORE UPDATE ON performance FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_templates_updated_at BEFORE UPDATE ON message_templates FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_alerts_updated_at BEFORE UPDATE ON alerts FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_tasks_updated_at BEFORE UPDATE ON tasks FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- ==========================================
-- COACH AVAILABILITY
-- ==========================================

CREATE TABLE coach_availability (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    coach_id UUID REFERENCES coaches(id) ON DELETE CASCADE,
    day_of_week INT NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6), -- 0=Sun, 1=Mon, ... 6=Sat
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_available BOOLEAN DEFAULT TRUE,
    is_class BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(coach_id, day_of_week, start_time)
);

CREATE TRIGGER update_coach_availability_updated_at BEFORE UPDATE ON coach_availability FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- ==========================================
-- INDEXES FOR FREQUENT QUERIES
-- ==========================================

CREATE INDEX idx_leads_stage ON leads(stage);
CREATE INDEX idx_leads_assigned_coach ON leads(assigned_coach_id);
CREATE INDEX idx_demos_demo_time ON demos(demo_time);
CREATE INDEX idx_students_batch_id ON students(batch_id);
CREATE INDEX idx_attendance_date ON attendance(date);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_student_id ON payments(student_id);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);

-- ==========================================
-- SEED DATA (Optional)
-- ==========================================

-- 1. Create Default Academy
INSERT INTO academies (id, academy_name, subscription_plan) VALUES
('00000000-0000-0000-0000-000000000000', 'Imperial Chess Academy', 'PRO')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE tournaments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    date DATE NOT NULL,
    location VARCHAR(255),
    type VARCHAR(50) DEFAULT 'INTERNAL', -- 'INTERNAL', 'EXTERNAL'
    status VARCHAR(50) DEFAULT 'UPCOMING', -- 'UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED'
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE tournament_registrations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    result VARCHAR(100), -- e.g., '1st Place', '3/5 points', etc.
    certificate_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tournament_id, student_id)
);

CREATE TABLE coach_payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    coach_id UUID NOT NULL REFERENCES coaches(id) ON DELETE CASCADE,
    amount NUMERIC(10, 2) NOT NULL,
    payment_date DATE NOT NULL,
    status payment_status DEFAULT 'COMPLETED',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add missing columns to existing tables
ALTER TABLE batches ADD COLUMN IF NOT EXISTS mode VARCHAR(20) DEFAULT 'OFFLINE'; -- 'ONLINE', 'OFFLINE'
ALTER TABLE batches ADD COLUMN IF NOT EXISTS is_trial BOOLEAN DEFAULT FALSE;

ALTER TABLE students ADD COLUMN IF NOT EXISTS scholarship_amount NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE students ADD COLUMN IF NOT EXISTS discount_type VARCHAR(50); -- 'PERCENTAGE', 'FIXED'

ALTER TABLE demos ADD COLUMN IF NOT EXISTS outcome VARCHAR(50); -- 'CONVERTED', 'LOST', 'FOLLOW_UP'

-- Add triggers for new tables
CREATE TRIGGER update_tournaments_updated_at BEFORE UPDATE ON tournaments FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_tournament_registrations_updated_at BEFORE UPDATE ON tournament_registrations FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_coach_payments_updated_at BEFORE UPDATE ON coach_payments FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Add indexes for new tables
CREATE INDEX idx_tournaments_academy ON tournaments(academy_id);
CREATE INDEX idx_tournament_registrations_student ON tournament_registrations(student_id);
CREATE INDEX idx_coach_payments_coach ON coach_payments(coach_id);
