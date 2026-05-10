import axios from 'axios';
import { supabase } from '../config/supabase';

// Map weakness type → Lichess puzzle themes
const WEAKNESS_TO_THEMES: Record<string, string[]> = {
  tactics: ['fork', 'pin', 'skewer', 'discoveredAttack', 'doubleCheck', 'sacrifice'],
  opening: ['opening', 'trappedPiece', 'exposedKing'],
  endgame: ['endgame', 'kingsideAttack', 'pawnEndgame', 'rookEndgame', 'promotion'],
  time_pressure: ['mateIn1', 'mateIn2', 'oneMove'], // Simple — solve quickly
};

function determineWeakestArea(profile: any) {
  const scores: Record<string, number> = {
    tactics: profile.tactics_weakness_score || 0,
    opening: profile.opening_weakness_score || 0,
    endgame: profile.endgame_weakness_score || 0,
    time_pressure: profile.time_pressure_weakness_score || 0,
  };
  return Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
}

async function fetchLichessPuzzles(theme: string, rating: number) {
  try {
    const response = await axios.get('https://lichess.org/api/puzzle/next', {
      params: { theme, rating },
      headers: { Authorization: `Bearer ${process.env.LICHESS_API_TOKEN}` }
    });
    return [response.data]; // Returns one puzzle per call
  } catch (error: any) {
    console.error('[PuzzleService] API Error:', error.message);
    return [];
  }
}

export async function assignWeeklyPuzzles(studentId: string, academyId: string, assignedBy?: string) {
  // 1. Get student weakness profile
  const { data: profile } = await supabase
    .from('student_weakness_profiles')
    .select('*')
    .eq('student_id', studentId)
    .single();

  // Default to tactics if no profile yet
  const weakestArea = profile ? determineWeakestArea(profile) : 'tactics';
  const themes = WEAKNESS_TO_THEMES[weakestArea] || WEAKNESS_TO_THEMES.tactics;
  const theme = themes[Math.floor(Math.random() * themes.length)];

  // 2. Get student's approximate puzzle rating
  const { data: student } = await supabase
    .from('students')
    .select('rating, lichess_puzzle_rating')
    .eq('id', studentId)
    .single();

  const puzzleRating = student?.lichess_puzzle_rating || 
    (student?.rating ? student.rating + 200 : 1200);

  // 3. Fetch 10 puzzles from Lichess
  const puzzles: any[] = [];
  for (let i = 0; i < 10; i++) {
    try {
      const result = await fetchLichessPuzzles(theme, puzzleRating);
      if (result[0]) puzzles.push(result[0]);
      await new Promise(r => setTimeout(r, 200)); // Rate limit pause
    } catch (e: any) {
      console.error('[PuzzleService] Failed to fetch puzzle:', e.message);
    }
  }

  // 4. Save assignments
  const assignments = puzzles.map((p: any) => ({
    academy_id: academyId,
    student_id: studentId,
    assigned_by: assignedBy,
    lichess_puzzle_id: p.puzzle?.id,
    puzzle_theme: theme,
    puzzle_rating: p.puzzle?.rating,
    puzzle_fen: p.game?.fen,
    puzzle_moves: p.puzzle?.solution?.join(' '),
    status: 'pending',
    assigned_at: new Date().toISOString(),
  }));

  if (assignments.length > 0) {
    const { error } = await supabase.from('puzzle_assignments').insert(assignments);
    if (error) throw error;
  }

  return { assigned: assignments.length, theme, weakestArea };
}
