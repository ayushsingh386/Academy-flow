-- ============================================================
-- Chess CRM — Database Hardening (Phase 2)
-- Row Level Security (RLS) and Performance Optimization
-- ============================================================

-- ── STEP 2B: HELPER FUNCTION ──
-- Redefining to use a table lookup for better security and stability
-- We'll ensure a 'users' table exists to store this mapping
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    academy_id UUID REFERENCES academies(id),
    role VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trigger to automatically sync auth.users to public.users on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, academy_id, role)
  VALUES (
    NEW.id, 
    (NEW.raw_user_meta_data->>'academy_id')::uuid,
    COALESCE(NEW.raw_user_meta_data->>'role', 'Owner')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Now the requested helper function
CREATE OR REPLACE FUNCTION get_user_academy_id()
RETURNS UUID
LANGUAGE SQL
SECURITY DEFINER
STABLE
AS $$
  SELECT academy_id 
  FROM public.users 
  WHERE id = auth.uid()
  LIMIT 1;
$$;

-- Backfill existing users into public.users
INSERT INTO public.users (id, academy_id, role)
SELECT 
    id, 
    (raw_user_meta_data->>'academy_id')::uuid,
    COALESCE(raw_user_meta_data->>'role', 'Owner')
FROM auth.users
ON CONFLICT (id) DO UPDATE SET
    academy_id = EXCLUDED.academy_id,
    role = EXCLUDED.role;

-- ── STEP 2C: APPLY RLS TO ALL TABLES ──

DO $$
DECLARE
    t text;
    tables_to_harden text[] := ARRAY[
        'students', 'batches', 'attendance', 'payments', 'leads', 
        'tournaments', 'tournament_registrations', 'coaches', 
        'staff', 'alerts', 'whatsapp_logs', 'batch_syllabus',
        'follow_ups', 'lead_activities', 'automation_rules'
    ];
BEGIN
    FOREACH t IN ARRAY tables_to_harden LOOP
        -- Check if table exists before applying RLS
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = t AND table_schema = 'public') THEN
            -- 1. Enable RLS
            EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
            
            -- 2. Drop old policies
            EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t || '_select_own_academy', t);
            EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t || '_insert_own_academy', t);
            EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t || '_update_own_academy', t);
            EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t || '_delete_own_academy', t);
            EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t || '_all', t);
            
            -- 3. Create SELECT policy
            EXECUTE format('CREATE POLICY %I ON %I FOR SELECT USING (academy_id = get_user_academy_id())', t || '_select_own_academy', t);
            
            -- 4. Create INSERT policy
            EXECUTE format('CREATE POLICY %I ON %I FOR INSERT WITH CHECK (academy_id = get_user_academy_id())', t || '_insert_own_academy', t);
            
            -- 5. Create UPDATE policy
            EXECUTE format('CREATE POLICY %I ON %I FOR UPDATE USING (academy_id = get_user_academy_id()) WITH CHECK (academy_id = get_user_academy_id())', t || '_update_own_academy', t);
            
            -- 6. Create DELETE policy
            EXECUTE format('CREATE POLICY %I ON %I FOR DELETE USING (academy_id = get_user_academy_id())', t || '_delete_own_academy', t);
        ELSE
            RAISE NOTICE 'Table % does not exist, skipping RLS.', t;
        END IF;
    END LOOP;
END $$;

-- Special Policy for audit_logs
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'audit_logs' AND table_schema = 'public') THEN
        ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "audit_logs_select_own_academy" ON audit_logs;
        CREATE POLICY "audit_logs_select_own_academy"
        ON audit_logs FOR SELECT
        USING (
          academy_id = get_user_academy_id()
          AND EXISTS (
            SELECT 1 FROM public.users 
            WHERE id = auth.uid() 
            AND role IN ('Owner', 'Admin')
          )
        );
    END IF;
END $$;

-- Special Policy for academies table
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'academies' AND table_schema = 'public') THEN
        ALTER TABLE academies ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "academies_select_own" ON academies;
        CREATE POLICY "academies_select_own"
        ON academies FOR SELECT
        USING (id = get_user_academy_id());
    END IF;
END $$;

-- ── STEP 2D: PERFORMANCE INDEXES ──

-- Students
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'students' AND column_name = 'updated_at' AND table_schema = 'public') THEN
        CREATE INDEX IF NOT EXISTS idx_students_academy_active ON students(academy_id, updated_at) WHERE updated_at IS NOT NULL;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'students' AND column_name = 'batch_id' AND table_schema = 'public') THEN
        CREATE INDEX IF NOT EXISTS idx_students_academy_batch ON students(academy_id, batch_id);
    END IF;
END $$;

-- Attendance
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'attendance' AND column_name = 'date' AND table_schema = 'public') THEN
        CREATE INDEX IF NOT EXISTS idx_attendance_academy_date ON attendance(academy_id, date DESC);
        CREATE INDEX IF NOT EXISTS idx_attendance_academy_student ON attendance(academy_id, student_id, date DESC);
    END IF;
END $$;

-- Payments
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payments' AND column_name = 'status' AND table_schema = 'public') THEN
        CREATE INDEX IF NOT EXISTS idx_payments_academy_status ON payments(academy_id, status, created_at DESC);
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payments' AND column_name = 'student_id' AND table_schema = 'public') THEN
        CREATE INDEX IF NOT EXISTS idx_payments_academy_student ON payments(academy_id, student_id);
    END IF;
END $$;

-- Leads
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'leads' AND column_name = 'stage' AND table_schema = 'public') THEN
        CREATE INDEX IF NOT EXISTS idx_leads_academy_stage ON leads(academy_id, stage, created_at DESC);
    END IF;
END $$;

-- Batches
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'batches' AND column_name = 'is_active' AND table_schema = 'public') THEN
        CREATE INDEX IF NOT EXISTS idx_batches_academy_active ON batches(academy_id) WHERE is_active = true;
    END IF;
END $$;

-- Tournaments
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tournaments' AND column_name = 'date' AND table_schema = 'public') THEN
        CREATE INDEX IF NOT EXISTS idx_tournaments_academy_date ON tournaments(academy_id, date DESC);
    ELSIF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tournaments' AND table_schema = 'public') THEN
        CREATE INDEX IF NOT EXISTS idx_tournaments_academy_basic ON tournaments(academy_id);
    END IF;
END $$;

-- Audit logs
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'audit_logs' AND table_schema = 'public') THEN
        CREATE INDEX IF NOT EXISTS idx_audit_academy_date ON audit_logs(academy_id, created_at DESC);
    END IF;
END $$;

-- ── STEP 2E: PRE-AGGREGATED SUMMARY TABLES ──

CREATE TABLE IF NOT EXISTS monthly_fee_summary (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  year_month VARCHAR(7) NOT NULL,
  total_collected DECIMAL(12,2) DEFAULT 0,
  total_pending DECIMAL(12,2) DEFAULT 0,
  total_overdue DECIMAL(12,2) DEFAULT 0,
  student_count INTEGER DEFAULT 0,
  payment_count INTEGER DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(academy_id, year_month)
);

ALTER TABLE monthly_fee_summary ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "monthly_fee_summary_select" ON monthly_fee_summary;
CREATE POLICY "monthly_fee_summary_select" ON monthly_fee_summary
  FOR SELECT USING (academy_id = get_user_academy_id());

CREATE TABLE IF NOT EXISTS daily_attendance_summary (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  batch_id UUID REFERENCES batches(id) ON DELETE SET NULL,
  date DATE NOT NULL,
  present_count INTEGER DEFAULT 0,
  absent_count INTEGER DEFAULT 0,
  late_count INTEGER DEFAULT 0,
  total_students INTEGER DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(academy_id, batch_id, date)
);

ALTER TABLE daily_attendance_summary ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "daily_attendance_summary_select" ON daily_attendance_summary;
CREATE POLICY "daily_attendance_summary_select" ON daily_attendance_summary
  FOR SELECT USING (academy_id = get_user_academy_id());
