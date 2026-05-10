-- Trial management
ALTER TABLE academies ADD COLUMN IF NOT EXISTS trial_started_at TIMESTAMPTZ;
ALTER TABLE academies ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ;
ALTER TABLE academies ADD COLUMN IF NOT EXISTS trial_converted_at TIMESTAMPTZ;
ALTER TABLE academies ADD COLUMN IF NOT EXISTS subscription_plan VARCHAR(30) DEFAULT 'trial';
-- plans: trial | starter | growth | professional | enterprise

-- Lead scoring extensions
ALTER TABLE leads ADD COLUMN IF NOT EXISTS score INTEGER DEFAULT 0;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS score_breakdown JSONB DEFAULT '{}';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS last_scored_at TIMESTAMPTZ;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS conversion_probability VARCHAR(10) DEFAULT 'low';
-- low | medium | high | hot

-- Onboarding checklist tracking per academy
CREATE TABLE IF NOT EXISTS onboarding_steps (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  step_key VARCHAR(50) NOT NULL, -- 'profile_complete' | 'first_student' | 'first_batch' | etc.
  completed_at TIMESTAMPTZ,
  UNIQUE(academy_id, step_key)
);

ALTER TABLE onboarding_steps ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "onboarding_steps_academy" ON onboarding_steps;
CREATE POLICY "onboarding_steps_academy" ON onboarding_steps
  FOR ALL USING (academy_id = get_user_academy_id());
