-- Migration: Levels Management System
CREATE TABLE IF NOT EXISTS levels (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE levels ENABLE ROW LEVEL SECURITY;

-- Select Policy
DROP POLICY IF EXISTS "levels_select_own_academy" ON levels;
CREATE POLICY "levels_select_own_academy" ON levels 
FOR SELECT USING (academy_id = get_user_academy_id());

-- Insert Policy
DROP POLICY IF EXISTS "levels_insert_own_academy" ON levels;
CREATE POLICY "levels_insert_own_academy" ON levels 
FOR INSERT WITH CHECK (academy_id = get_user_academy_id());

-- Update Policy
DROP POLICY IF EXISTS "levels_update_own_academy" ON levels;
CREATE POLICY "levels_update_own_academy" ON levels 
FOR UPDATE USING (academy_id = get_user_academy_id()) 
WITH CHECK (academy_id = get_user_academy_id());

-- Delete Policy
DROP POLICY IF EXISTS "levels_delete_own_academy" ON levels;
CREATE POLICY "levels_delete_own_academy" ON levels 
FOR DELETE USING (academy_id = get_user_academy_id());
