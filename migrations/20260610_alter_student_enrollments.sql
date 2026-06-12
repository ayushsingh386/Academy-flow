-- Alter student_enrollments table to add extra fields
ALTER TABLE student_enrollments 
  ADD COLUMN IF NOT EXISTS student_id uuid REFERENCES students(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS level text,
  ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS coach_id uuid REFERENCES coaches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS enrolling_person text;

-- Add performance indices
CREATE INDEX IF NOT EXISTS idx_enrollments_student_id ON student_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_branch_id ON student_enrollments(branch_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_coach_id ON student_enrollments(coach_id);
