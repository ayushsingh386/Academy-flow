-- Super admin users table (platform owners only — not tenant users)
CREATE TABLE IF NOT EXISTS super_admins (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name VARCHAR(100),
  is_active BOOLEAN DEFAULT true,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Academy health scores (computed nightly)
CREATE TABLE IF NOT EXISTS academy_health_scores (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  score INTEGER NOT NULL, -- 0-100
  score_breakdown JSONB,
  churn_risk VARCHAR(10), -- low | medium | high | critical
  computed_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(academy_id)
);

-- Note: RLS is typically not applied to super_admins table as it's purely internal,
-- but we should ensure no tenant user can access it via API.
-- The superAdminGuard handles this at the application layer.
