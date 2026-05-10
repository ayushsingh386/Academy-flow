-- ═══════════════════════════════════════════════════════════════
-- PHASE 1 — COACH AVAILABILITY & DEMO MANAGEMENT INTELLIGENCE
-- ═══════════════════════════════════════════════════════════════

-- ═══ STEP 1B: COACH PROFILES EXTENSION ═══
-- Extend existing coach users with scheduling intelligence data
-- SAFE: Only adds columns if they don't exist

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS expertise_level VARCHAR(20) DEFAULT 'intermediate';
-- Values: beginner_specialist | intermediate | advanced | all_levels

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS languages TEXT[] DEFAULT ARRAY['English'];
-- e.g. ['Hindi', 'English', 'Marathi']

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS max_demos_per_day INTEGER DEFAULT 4;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS max_students INTEGER DEFAULT 30;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS current_student_count INTEGER DEFAULT 0;

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS demo_conversion_rate DECIMAL(5,2) DEFAULT 0;
-- Auto-computed: (demos_converted / demos_total) * 100

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS avg_demo_rating DECIMAL(3,2) DEFAULT 0;
-- 1.00 to 5.00 — from post-demo feedback

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_available_for_demos BOOLEAN DEFAULT true;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS timezone VARCHAR(50) DEFAULT 'Asia/Kolkata';

-- ═══ COACH WEEKLY AVAILABILITY TEMPLATES ═══
-- Recurring weekly schedule template (reusable)
CREATE TABLE IF NOT EXISTS coach_availability_templates (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  coach_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  -- 0=Sunday, 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday

  slot_start TIME NOT NULL,  -- e.g. '10:00:00'
  slot_end TIME NOT NULL,    -- e.g. '11:00:00'

  slot_type VARCHAR(20) DEFAULT 'both',
  -- 'demo_only' | 'class_only' | 'both'

  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(coach_id, day_of_week, slot_start),
  CHECK (slot_end > slot_start)
);

-- ═══ COACH SPECIFIC DATE AVAILABILITY ═══
-- Overrides for specific dates (holidays, vacations, extra slots)
CREATE TABLE IF NOT EXISTS coach_availability_overrides (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  coach_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

  override_date DATE NOT NULL,
  override_type VARCHAR(20) NOT NULL,
  -- 'blocked' (unavailable) | 'extra_slot' (additional availability)

  slot_start TIME,  -- NULL if entire day blocked
  slot_end TIME,
  reason TEXT,      -- 'Holiday', 'Tournament', 'Sick', etc.

  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(coach_id, override_date, slot_start)
);

-- ═══ AVAILABLE DEMO SLOTS (Computed/Materialized View) ═══
-- Generated from templates minus overrides minus existing bookings
-- This is queried when showing available slots to leads
CREATE TABLE IF NOT EXISTS coach_available_slots (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  coach_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

  slot_date DATE NOT NULL,
  slot_start TIMESTAMPTZ NOT NULL,
  slot_end TIMESTAMPTZ NOT NULL,

  slot_status VARCHAR(20) DEFAULT 'available',
  -- 'available' | 'booked' | 'blocked' | 'expired'

  booked_by_lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
  booked_at TIMESTAMPTZ,

  -- Optimistic lock version for race condition prevention
  version INTEGER DEFAULT 1,

  UNIQUE(coach_id, slot_start)
);

-- ═══ DEMO SESSIONS (Core booking table) ═══
CREATE TABLE IF NOT EXISTS demo_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  coach_id UUID NOT NULL REFERENCES public.users(id) ON DELETE SET NULL,
  slot_id UUID REFERENCES coach_available_slots(id) ON DELETE SET NULL,

  -- Scheduling
  scheduled_at TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER DEFAULT 30,
  timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',

  -- Meeting
  meeting_platform VARCHAR(20) DEFAULT 'google_meet',
  -- 'google_meet' | 'zoom' | 'physical' | 'phone'
  meeting_link TEXT,
  meeting_id VARCHAR(100),  -- Platform-specific meeting ID
  meeting_password VARCHAR(50),

  -- Status lifecycle
  status VARCHAR(30) DEFAULT 'scheduled',
  -- scheduled → reminded → in_progress → completed → no_show → cancelled → rescheduled

  -- Lead/student context
  student_name VARCHAR(100),
  student_age INTEGER,
  student_current_level VARCHAR(30),
  -- 'complete_beginner' | 'beginner' | 'intermediate' | 'advanced'
  student_goals TEXT,
  preferred_language VARCHAR(30),
  parent_name VARCHAR(100),
  parent_phone VARCHAR(20),
  special_notes TEXT,

  -- Reminders sent tracking
  reminder_24h_sent BOOLEAN DEFAULT false,
  reminder_1h_sent BOOLEAN DEFAULT false,
  reminder_15min_sent BOOLEAN DEFAULT false,

  -- Outcome
  demo_outcome VARCHAR(20),
  -- 'enrolled' | 'follow_up' | 'not_interested' | 'no_show' | 'rescheduled'
  outcome_recorded_at TIMESTAMPTZ,
  outcome_notes TEXT,

  -- Follow-up
  follow_up_scheduled_at TIMESTAMPTZ,
  follow_up_completed BOOLEAN DEFAULT false,

  -- Conversion
  converted_to_student_id UUID REFERENCES students(id) ON DELETE SET NULL,
  converted_to_batch_id UUID REFERENCES batches(id) ON DELETE SET NULL,
  converted_at TIMESTAMPTZ,

  -- Metadata
  created_by UUID REFERENCES public.users(id),
  cancelled_by UUID REFERENCES public.users(id),
  cancellation_reason TEXT,
  rescheduled_from_id UUID REFERENCES demo_sessions(id),

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ═══ DEMO FEEDBACK ═══
CREATE TABLE IF NOT EXISTS demo_feedback (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  demo_id UUID NOT NULL REFERENCES demo_sessions(id) ON DELETE CASCADE,
  coach_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,

  -- Parent/Lead feedback (collected via WhatsApp/email link)
  parent_rating INTEGER CHECK (parent_rating BETWEEN 1 AND 5),
  parent_liked TEXT,
  parent_concerns TEXT,
  would_enroll BOOLEAN,
  parent_submitted_at TIMESTAMPTZ,

  -- Coach internal feedback (filled by coach after demo)
  coach_assessment_level VARCHAR(30),
  coach_recommended_batch_id UUID REFERENCES batches(id),
  coach_recommended_curriculum_level VARCHAR(30),
  coach_notes TEXT,
  coach_conversion_confidence INTEGER CHECK (coach_conversion_confidence BETWEEN 1 AND 10),
  coach_submitted_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(demo_id)
);

-- ═══ COACH ANALYTICS SNAPSHOTS ═══
-- Pre-computed analytics refreshed nightly
CREATE TABLE IF NOT EXISTS coach_analytics_snapshots (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  coach_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  period VARCHAR(7) NOT NULL,  -- "2025-06" (year-month)

  -- Demo metrics
  demos_scheduled INTEGER DEFAULT 0,
  demos_completed INTEGER DEFAULT 0,
  demos_no_show INTEGER DEFAULT 0,
  demos_converted INTEGER DEFAULT 0,
  conversion_rate DECIMAL(5,2) DEFAULT 0,

  -- Student metrics
  students_retained INTEGER DEFAULT 0,
  students_churned INTEGER DEFAULT 0,
  retention_rate DECIMAL(5,2) DEFAULT 0,

  -- Attendance punctuality
  classes_on_time INTEGER DEFAULT 0,
  classes_late INTEGER DEFAULT 0,
  punctuality_rate DECIMAL(5,2) DEFAULT 0,

  -- Ratings
  avg_parent_rating DECIMAL(3,2) DEFAULT 0,
  avg_coach_confidence DECIMAL(3,2) DEFAULT 0,

  -- Best performing slots
  best_day_of_week INTEGER,  -- 0-6
  best_hour_of_day INTEGER,  -- 0-23

  computed_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(coach_id, period)
);

-- ═══ ENROLLMENT AUTOMATION QUEUE ═══
-- Post-demo automation tasks
CREATE TABLE IF NOT EXISTS post_demo_automation_queue (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  demo_id UUID NOT NULL REFERENCES demo_sessions(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,

  automation_type VARCHAR(50) NOT NULL,
  -- 'send_enrollment_cta' | 'send_batch_recommendation' |
  -- 'send_follow_up_whatsapp' | 'create_student_profile' |
  -- 'send_curriculum_recommendation' | 'send_payment_link'

  payload JSONB DEFAULT '{}',
  status VARCHAR(20) DEFAULT 'pending',
  -- 'pending' | 'processing' | 'completed' | 'failed' | 'skipped'

  scheduled_for TIMESTAMPTZ NOT NULL,
  executed_at TIMESTAMPTZ,
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ═══ STEP 1C: APPLY RLS TO ALL NEW TABLES ═══

-- Coach availability templates
ALTER TABLE coach_availability_templates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "coach_avail_templates_academy" ON coach_availability_templates;
CREATE POLICY "coach_avail_templates_academy" ON coach_availability_templates
  FOR ALL USING (academy_id = get_user_academy_id());

-- Coach availability overrides
ALTER TABLE coach_availability_overrides ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "coach_avail_overrides_academy" ON coach_availability_overrides;
CREATE POLICY "coach_avail_overrides_academy" ON coach_availability_overrides
  FOR ALL USING (academy_id = get_user_academy_id());

-- Coach available slots
ALTER TABLE coach_available_slots ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "coach_slots_academy" ON coach_available_slots;
CREATE POLICY "coach_slots_academy" ON coach_available_slots
  FOR ALL USING (academy_id = get_user_academy_id());

-- Demo sessions
ALTER TABLE demo_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "demo_sessions_academy" ON demo_sessions;
CREATE POLICY "demo_sessions_academy" ON demo_sessions
  FOR ALL USING (academy_id = get_user_academy_id());

-- Demo feedback
ALTER TABLE demo_feedback ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "demo_feedback_academy" ON demo_feedback;
CREATE POLICY "demo_feedback_academy" ON demo_feedback
  FOR ALL USING (academy_id = get_user_academy_id());

-- Coach analytics snapshots
ALTER TABLE coach_analytics_snapshots ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "coach_analytics_academy" ON coach_analytics_snapshots;
CREATE POLICY "coach_analytics_academy" ON coach_analytics_snapshots
  FOR ALL USING (academy_id = get_user_academy_id());

-- Post-demo automation queue
ALTER TABLE post_demo_automation_queue ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "post_demo_queue_academy" ON post_demo_automation_queue;
CREATE POLICY "post_demo_queue_academy" ON post_demo_automation_queue
  FOR ALL USING (academy_id = get_user_academy_id());

-- ═══ STEP 1D: PERFORMANCE INDEXES ═══

-- Coach available slots: most critical — queried on every scheduling request
CREATE INDEX IF NOT EXISTS idx_slots_coach_date_status
  ON coach_available_slots(coach_id, slot_date, slot_status)
  WHERE slot_status = 'available';

CREATE INDEX IF NOT EXISTS idx_slots_academy_date_status
  ON coach_available_slots(academy_id, slot_date, slot_status)
  WHERE slot_status = 'available';

-- Demo sessions: common filter patterns
CREATE INDEX IF NOT EXISTS idx_demos_academy_status
  ON demo_sessions(academy_id, status, scheduled_at DESC);

CREATE INDEX IF NOT EXISTS idx_demos_coach_date
  ON demo_sessions(coach_id, scheduled_at DESC);

CREATE INDEX IF NOT EXISTS idx_demos_lead
  ON demo_sessions(lead_id, created_at DESC);

-- Reminders: cron job queries upcoming demos needing reminders
CREATE INDEX IF NOT EXISTS idx_demos_reminders
  ON demo_sessions(scheduled_at, status, reminder_24h_sent, reminder_1h_sent)
  WHERE status = 'scheduled';

-- Availability templates: daily slot generation
CREATE INDEX IF NOT EXISTS idx_avail_templates_coach_day
  ON coach_availability_templates(coach_id, day_of_week)
  WHERE is_active = true;

-- Post-demo queue: cron processor query
CREATE INDEX IF NOT EXISTS idx_post_demo_queue_pending
  ON post_demo_automation_queue(scheduled_for, status)
  WHERE status = 'pending';

-- Coach analytics: dashboard queries
CREATE INDEX IF NOT EXISTS idx_coach_analytics_academy_period
  ON coach_analytics_snapshots(academy_id, period DESC);

-- ═══ STEP 1E: RACE CONDITION PREVENTION: OPTIMISTIC LOCKING ═══

-- Atomic slot booking function — prevents race conditions at DB level
CREATE OR REPLACE FUNCTION book_demo_slot(
  p_slot_id UUID,
  p_lead_id UUID,
  p_expected_version INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_slot coach_available_slots;
BEGIN
  -- Acquire row-level lock on this specific slot
  SELECT * INTO v_slot
  FROM coach_available_slots
  WHERE id = p_slot_id
  FOR UPDATE NOWAIT;  -- Fail immediately if another transaction has the lock

  -- Check slot is still available
  IF v_slot.slot_status != 'available' THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'slot_already_booked',
      'message', 'This slot was just booked by someone else. Please select another.'
    );
  END IF;

  -- Optimistic lock version check
  IF v_slot.version != p_expected_version THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'version_mismatch',
      'message', 'Slot state changed. Please refresh and try again.'
    );
  END IF;

  -- Mark slot as booked atomically
  UPDATE coach_available_slots
  SET
    slot_status = 'booked',
    booked_by_lead_id = p_lead_id,
    booked_at = NOW(),
    version = version + 1
  WHERE id = p_slot_id;

  RETURN jsonb_build_object('success', true, 'slot_id', p_slot_id);

EXCEPTION
  WHEN lock_not_available THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'concurrent_booking',
      'message', 'Another booking is in progress. Please wait a moment and retry.'
    );
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'internal_error',
      'message', SQLERRM
    );
END;
$$;

-- Slot release function (for cancellations)
CREATE OR REPLACE FUNCTION release_demo_slot(p_slot_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE coach_available_slots
  SET
    slot_status = 'available',
    booked_by_lead_id = NULL,
    booked_at = NULL,
    version = version + 1
  WHERE id = p_slot_id;
END;
$$;
