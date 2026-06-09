-- Enable RLS for branches table
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;

-- Select Policy
DROP POLICY IF EXISTS "branches_select_own_academy" ON branches;
CREATE POLICY "branches_select_own_academy" ON branches 
FOR SELECT USING (academy_id = get_user_academy_id());

-- Insert Policy
DROP POLICY IF EXISTS "branches_insert_own_academy" ON branches;
CREATE POLICY "branches_insert_own_academy" ON branches 
FOR INSERT WITH CHECK (academy_id = get_user_academy_id());

-- Update Policy
DROP POLICY IF EXISTS "branches_update_own_academy" ON branches;
CREATE POLICY "branches_update_own_academy" ON branches 
FOR UPDATE USING (academy_id = get_user_academy_id()) 
WITH CHECK (academy_id = get_user_academy_id());

-- Delete Policy
DROP POLICY IF EXISTS "branches_delete_own_academy" ON branches;
CREATE POLICY "branches_delete_own_academy" ON branches 
FOR DELETE USING (academy_id = get_user_academy_id());
