-- Curriculum modules (defined by academy owner)
CREATE TABLE IF NOT EXISTS curriculum_modules (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  title VARCHAR(100) NOT NULL,
  category VARCHAR(30) NOT NULL, -- 'opening' | 'tactics' | 'endgame' | 'strategy'
  level INTEGER NOT NULL, -- 1=Beginner, 2=Intermediate, 3=Advanced, 4=Expert
  description TEXT,
  recommended_rating_min INTEGER,
  recommended_rating_max INTEGER,
  order_index INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true
);

-- Student curriculum progress
CREATE TABLE IF NOT EXISTS student_curriculum_progress (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  module_id UUID NOT NULL REFERENCES curriculum_modules(id) ON DELETE CASCADE,
  coach_id UUID REFERENCES users(id),
  status VARCHAR(20) DEFAULT 'not_started', -- not_started | in_progress | completed
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  coach_notes TEXT,
  UNIQUE(student_id, module_id)
);

-- Monthly AI reports
CREATE TABLE IF NOT EXISTS monthly_reports (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  coach_id UUID REFERENCES users(id),
  report_month VARCHAR(7) NOT NULL, -- "2025-06"
  
  -- Raw data snapshot used for generation
  attendance_percentage INTEGER,
  rating_start INTEGER,
  rating_end INTEGER,
  rating_change INTEGER,
  puzzles_completed INTEGER,
  tournaments_played INTEGER,
  
  -- AI generated content
  ai_summary TEXT, -- 150-word parent-friendly summary
  strengths TEXT[],
  areas_for_improvement TEXT[],
  training_recommendations TEXT,
  coach_personal_note TEXT, -- Manually added by coach before sending
  
  -- Status
  status VARCHAR(20) DEFAULT 'draft', -- draft | approved | sent
  pdf_url TEXT, -- Stored in Supabase Storage after generation
  sent_at TIMESTAMPTZ,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, report_month)
);

-- Apply RLS
ALTER TABLE curriculum_modules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "curriculum_academy" ON curriculum_modules;
CREATE POLICY "curriculum_academy" ON curriculum_modules
  FOR ALL USING (academy_id = get_user_academy_id());

ALTER TABLE student_curriculum_progress ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "curriculum_progress_academy" ON student_curriculum_progress;
CREATE POLICY "curriculum_progress_academy" ON student_curriculum_progress
  FOR ALL USING (academy_id = get_user_academy_id());

ALTER TABLE monthly_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "monthly_reports_academy" ON monthly_reports;
CREATE POLICY "monthly_reports_academy" ON monthly_reports
  FOR ALL USING (academy_id = get_user_academy_id());
