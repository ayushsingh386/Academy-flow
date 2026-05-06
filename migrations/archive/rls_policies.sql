-- ============================================================
-- Chess CRM — Supabase Row Level Security Policies
-- Run AFTER migrate_v2.sql in Supabase SQL Editor
-- NOTE: The backend uses the service_role key, which bypasses RLS.
-- RLS here protects against any direct client-side Supabase access.
-- ============================================================

-- ── Helper function to extract academy_id from JWT user_metadata ──
CREATE OR REPLACE FUNCTION get_user_academy_id()
RETURNS UUID AS $$
  SELECT COALESCE(
    (auth.jwt() -> 'user_metadata' ->> 'academy_id')::uuid,
    '00000000-0000-0000-0000-000000000000'::uuid
  );
$$ LANGUAGE sql STABLE;

-- ── ACADEMIES ──────────────────────────────────────────────────
ALTER TABLE academies ENABLE ROW LEVEL SECURITY;

-- Only the academy owner can read/write
CREATE POLICY "academies_select" ON academies
  FOR SELECT USING (id = get_user_academy_id());

CREATE POLICY "academies_update" ON academies
  FOR UPDATE USING (id = get_user_academy_id());

-- ── COACHES ────────────────────────────────────────────────────
ALTER TABLE coaches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "coaches_all" ON coaches
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── LEADS ──────────────────────────────────────────────────────
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "leads_all" ON leads
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── LEAD_ACTIVITIES ────────────────────────────────────────────
ALTER TABLE lead_activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "lead_activities_all" ON lead_activities
  FOR ALL USING (
    lead_id IN (
      SELECT id FROM leads WHERE academy_id = get_user_academy_id()
    )
  );

-- ── DEMOS ──────────────────────────────────────────────────────
ALTER TABLE demos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "demos_all" ON demos
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── BATCHES ────────────────────────────────────────────────────
ALTER TABLE batches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "batches_all" ON batches
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── STUDENTS ───────────────────────────────────────────────────
ALTER TABLE students ENABLE ROW LEVEL SECURITY;

CREATE POLICY "students_all" ON students
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── ATTENDANCE ─────────────────────────────────────────────────
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;

CREATE POLICY "attendance_all" ON attendance
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── PAYMENTS ───────────────────────────────────────────────────
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payments_all" ON payments
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── PERFORMANCE ────────────────────────────────────────────────
ALTER TABLE performance ENABLE ROW LEVEL SECURITY;

CREATE POLICY "performance_all" ON performance
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── MESSAGE_TEMPLATES ──────────────────────────────────────────
ALTER TABLE message_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "templates_all" ON message_templates
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── ALERTS ─────────────────────────────────────────────────────
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "alerts_all" ON alerts
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── TASKS ──────────────────────────────────────────────────────
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tasks_all" ON tasks
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── COACH_AVAILABILITY ─────────────────────────────────────────
ALTER TABLE coach_availability ENABLE ROW LEVEL SECURITY;

CREATE POLICY "coach_availability_all" ON coach_availability
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── SUBSCRIPTIONS ──────────────────────────────────────────────
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subscriptions_all" ON subscriptions
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── AI_INSIGHTS ────────────────────────────────────────────────
ALTER TABLE ai_insights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ai_insights_all" ON ai_insights
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── VERIFY ─────────────────────────────────────────────────────
-- To verify policies are applied, run:
-- SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public';
-- ── TOURNAMENTS ────────────────────────────────────────────────
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tournaments_all" ON tournaments
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── TOURNAMENT_REGISTRATIONS ────────────────────────────────────
ALTER TABLE tournament_registrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tournament_registrations_all" ON tournament_registrations
  FOR ALL USING (academy_id = get_user_academy_id());

-- ── COACH_PAYMENTS ──────────────────────────────────────────────
ALTER TABLE coach_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "coach_payments_all" ON coach_payments
  FOR ALL USING (academy_id = get_user_academy_id());
