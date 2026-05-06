-- ============================================================
-- Chess CRM — Staff Management and RBAC Extension
-- ============================================================

-- Create Staff table for custom username/password login
CREATE TABLE IF NOT EXISTS staff (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    username VARCHAR(255) NOT NULL,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(255),
    email VARCHAR(255), -- Optional contact email
    phone VARCHAR(50),
    role VARCHAR(50) NOT NULL, -- 'Admin', 'Coach', 'Sales Person'
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(academy_id, username)
);

-- Track staff login history
CREATE TABLE IF NOT EXISTS staff_login_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    login_at TIMESTAMPTZ DEFAULT NOW(),
    ip_address VARCHAR(45),
    user_agent TEXT
);

-- Add triggers for updated_at
CREATE TRIGGER update_staff_updated_at BEFORE UPDATE ON staff FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Enable RLS on new tables
ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_login_history ENABLE ROW LEVEL SECURITY;

-- Policies for Staff (Owner can manage all staff in their academy)
CREATE POLICY "staff_owner_all" ON staff
    FOR ALL USING (academy_id = (auth.jwt() -> 'user_metadata' ->> 'academy_id')::uuid);

CREATE POLICY "staff_login_history_owner_select" ON staff_login_history
    FOR SELECT USING (academy_id = (auth.jwt() -> 'user_metadata' ->> 'academy_id')::uuid);

-- Indexes for performance
CREATE INDEX idx_staff_academy ON staff(academy_id);
CREATE INDEX idx_staff_username ON staff(username);
CREATE INDEX idx_staff_login_history_staff ON staff_login_history(staff_id);
