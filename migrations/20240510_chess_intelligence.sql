-- Phase 3: Chess Intelligence Database Schema
-- PURPOSE: Store student game analysis, weakness profiles, and puzzle assignments
-- SECURITY: Every table is academy-scoped with RLS

-- 1. Extend Students table
ALTER TABLE students ADD COLUMN IF NOT EXISTS fide_id VARCHAR(20);
-- Note: lichess_username already exists in schema.sql but we ensure it's here
ALTER TABLE students ADD COLUMN IF NOT EXISTS lichess_username VARCHAR(50);
ALTER TABLE students ADD COLUMN IF NOT EXISTS lichess_puzzle_rating INTEGER;

-- 1.1 Hotfix for existing tables (in case they already exist but lack columns)
ALTER TABLE student_game_analyses ADD COLUMN IF NOT EXISTS analyzed_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE puzzle_assignments ADD COLUMN IF NOT EXISTS solved_at TIMESTAMPTZ;

-- 2. Game analysis storage
CREATE TABLE IF NOT EXISTS student_game_analyses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  lichess_game_id VARCHAR(50) NOT NULL,
  played_at TIMESTAMPTZ,
  color VARCHAR(5), -- 'white' or 'black'
  result VARCHAR(10), -- 'win' | 'loss' | 'draw'
  opening_eco VARCHAR(5),
  opening_name TEXT,
  time_control VARCHAR(20),
  opponent_rating INTEGER,
  student_rating_before INTEGER,
  student_rating_after INTEGER,
  
  -- Analysis results
  blunder_count INTEGER DEFAULT 0,
  mistake_count INTEGER DEFAULT 0,
  inaccuracy_count INTEGER DEFAULT 0,
  first_blunder_move INTEGER, -- move number of first blunder
  phase_lost VARCHAR(20), -- 'opening' | 'middlegame' | 'endgame'
  has_time_pressure BOOLEAN DEFAULT FALSE,
  critical_moments JSONB, -- Array of {move, fen, evaluation}
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  analyzed_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, lichess_game_id)
);

-- 3. Aggregated weakness profile
CREATE TABLE IF NOT EXISTS student_weakness_profiles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  
  -- Weakness scores (0-100, higher = weaker in that area)
  opening_weakness_score INTEGER DEFAULT 0,
  tactics_weakness_score INTEGER DEFAULT 0,
  endgame_weakness_score INTEGER DEFAULT 0,
  time_pressure_weakness_score INTEGER DEFAULT 0,
  
  -- Common problem openings (as ECO codes)
  weak_openings_as_white TEXT[], -- e.g. ['E60', 'D02']
  weak_openings_as_black TEXT[],
  
  -- Improvement suggestions
  primary_recommendation TEXT,
  secondary_recommendation TEXT,
  
  games_analyzed INTEGER DEFAULT 0,
  last_analyzed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id)
);

-- 4. Puzzle assignments
CREATE TABLE IF NOT EXISTS puzzle_assignments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES auth.users(id),
  
  lichess_puzzle_id VARCHAR(20) NOT NULL,
  puzzle_theme VARCHAR(50), -- 'fork', 'pin', 'skewer', 'endgame', etc.
  puzzle_rating INTEGER,
  puzzle_fen TEXT,
  puzzle_moves TEXT, -- Solution moves in UCI format
  
  -- Completion tracking
  status VARCHAR(20) DEFAULT 'pending', -- pending | completed | skipped
  solved_correctly BOOLEAN,
  attempts INTEGER DEFAULT 0,
  time_taken_seconds INTEGER,
  hint_used BOOLEAN DEFAULT false,
  
  assigned_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  solved_at TIMESTAMPTZ
);

-- Enable RLS
ALTER TABLE student_game_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_weakness_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE puzzle_assignments ENABLE ROW LEVEL SECURITY;

-- Apply Tenant Isolation Policies (SELECT/ALL)
-- We reuse get_user_academy_id() from Phase 2
DO $$ BEGIN
    -- Game Analyses
    DROP POLICY IF EXISTS game_analyses_academy ON student_game_analyses;
    CREATE POLICY game_analyses_academy ON student_game_analyses
      FOR ALL USING (academy_id = get_user_academy_id());

    -- Weakness Profiles
    DROP POLICY IF EXISTS weakness_profiles_academy ON student_weakness_profiles;
    CREATE POLICY weakness_profiles_academy ON student_weakness_profiles
      FOR ALL USING (academy_id = get_user_academy_id());

    -- Puzzle Assignments
    DROP POLICY IF EXISTS puzzle_assignments_academy ON puzzle_assignments;
    CREATE POLICY puzzle_assignments_academy ON puzzle_assignments
      FOR ALL USING (academy_id = get_user_academy_id());
END $$;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_game_analyses_student_played 
  ON student_game_analyses(student_id, played_at DESC);
CREATE INDEX IF NOT EXISTS idx_puzzle_assignments_student_status 
  ON puzzle_assignments(student_id, status);
CREATE INDEX IF NOT EXISTS idx_weakness_profiles_student 
  ON student_weakness_profiles(student_id);
