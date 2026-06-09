-- Create student_enrollments table
CREATE TABLE IF NOT EXISTS student_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academy_id uuid REFERENCES academies(id) ON DELETE CASCADE NOT NULL,
  student_name text NOT NULL,
  mobile text NOT NULL,                    -- international format: 919876543210
  email text,
  program text NOT NULL,                   -- e.g. "Beginner Batch A", "Advanced Program"
  fee_amount numeric(10,2) NOT NULL,
  fee_due_date date NOT NULL,
  fee_paid boolean DEFAULT false,
  fee_paid_at timestamptz,
  enrolled_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create fee_reminder_logs table
CREATE TABLE IF NOT EXISTS fee_reminder_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academy_id uuid REFERENCES academies(id) ON DELETE CASCADE NOT NULL,
  enrollment_id uuid REFERENCES student_enrollments(id) ON DELETE CASCADE,
  student_name text NOT NULL,
  mobile text NOT NULL,
  reminder_type text CHECK (
    reminder_type IN ('7_days', '3_days', 'due_today', 'overdue')
  ),
  whatsapp_message_id text,
  status text CHECK (
    status IN ('sent', 'failed', 'skipped')
  ),
  error_message text,
  sent_at timestamptz DEFAULT now()
);

-- Performance indices
CREATE INDEX IF NOT EXISTS idx_enrollments_due_date ON student_enrollments(fee_due_date);
CREATE INDEX IF NOT EXISTS idx_enrollments_paid ON student_enrollments(fee_paid);
CREATE INDEX IF NOT EXISTS idx_reminder_logs_enrollment ON fee_reminder_logs(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_reminder_logs_sent_at ON fee_reminder_logs(sent_at);
CREATE INDEX IF NOT EXISTS idx_enrollments_academy_id ON student_enrollments(academy_id);
CREATE INDEX IF NOT EXISTS idx_reminder_logs_academy_id ON fee_reminder_logs(academy_id);

-- Enable RLS
ALTER TABLE student_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_reminder_logs ENABLE ROW LEVEL SECURITY;

-- student_enrollments policies
DROP POLICY IF EXISTS "student_enrollments_select" ON student_enrollments;
CREATE POLICY "student_enrollments_select" ON student_enrollments 
FOR SELECT USING (academy_id = get_user_academy_id());

DROP POLICY IF EXISTS "student_enrollments_insert" ON student_enrollments;
CREATE POLICY "student_enrollments_insert" ON student_enrollments 
FOR INSERT WITH CHECK (academy_id = get_user_academy_id());

DROP POLICY IF EXISTS "student_enrollments_update" ON student_enrollments;
CREATE POLICY "student_enrollments_update" ON student_enrollments 
FOR UPDATE USING (academy_id = get_user_academy_id()) WITH CHECK (academy_id = get_user_academy_id());

DROP POLICY IF EXISTS "student_enrollments_delete" ON student_enrollments;
CREATE POLICY "student_enrollments_delete" ON student_enrollments 
FOR DELETE USING (academy_id = get_user_academy_id());

-- fee_reminder_logs policies
DROP POLICY IF EXISTS "fee_reminder_logs_select" ON fee_reminder_logs;
CREATE POLICY "fee_reminder_logs_select" ON fee_reminder_logs 
FOR SELECT USING (academy_id = get_user_academy_id());

DROP POLICY IF EXISTS "fee_reminder_logs_insert" ON fee_reminder_logs;
CREATE POLICY "fee_reminder_logs_insert" ON fee_reminder_logs 
FOR INSERT WITH CHECK (academy_id = get_user_academy_id());

DROP POLICY IF EXISTS "fee_reminder_logs_update" ON fee_reminder_logs;
CREATE POLICY "fee_reminder_logs_update" ON fee_reminder_logs 
FOR UPDATE USING (academy_id = get_user_academy_id()) WITH CHECK (academy_id = get_user_academy_id());

DROP POLICY IF EXISTS "fee_reminder_logs_delete" ON fee_reminder_logs;
CREATE POLICY "fee_reminder_logs_delete" ON fee_reminder_logs 
FOR DELETE USING (academy_id = get_user_academy_id());
