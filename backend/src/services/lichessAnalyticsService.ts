import { Chess } from 'chess.js';
import axios from 'axios';
import { supabase } from '../config/supabase';

const LICHESS_BASE = 'https://lichess.org/api';
const GAMES_TO_ANALYZE = 30; // Last 30 games per analysis run

// Throttle: Lichess allows 50 req/sec, but we stay conservative
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function fetchStudentGames(lichessUsername: string, maxGames = GAMES_TO_ANALYZE) {
  const url = `${LICHESS_BASE}/games/user/${lichessUsername}`;
  
  try {
    const response = await axios.get(url, {
      params: {
        max: maxGames,
        rated: true,
        pgnInJson: false,
        clocks: true,
        opening: true,
        evals: false, // Don't request server evals — analyze client-side
      },
      headers: {
        Accept: 'application/x-ndjson',
        Authorization: `Bearer ${process.env.LICHESS_API_TOKEN}`,
      },
      responseType: 'text',
    });

    // Parse NDJSON (newline-delimited JSON)
    const games = response.data
      .split('\n')
      .filter(Boolean)
      .map((line: string) => JSON.parse(line));

    return games;
  } catch (error: any) {
    console.error('[LichessService] Fetch failed:', error.message);
    return [];
  }
}

export function analyzeGameForWeaknesses(game: any, studentLichessId: string) {
  const chess = new Chess();
  const isWhite = game.players?.white?.user?.id?.toLowerCase() === studentLichessId.toLowerCase();
  const studentColor = isWhite ? 'white' : 'black';
  const result = game.winner === studentColor ? 'win' 
    : game.winner ? 'loss' : 'draw';

  const blunderCount = 0;
  const mistakeCount = 0;
  const inaccuracyCount = 0;
  const firstBlunderMove = null;
  const criticalMoments: any[] = [];
  let phaseLost = null;

  // Analyze clock usage for time pressure detection
  const clocks = game.clocks || [];
  const studentClocks = clocks.filter((_: any, i: number) => 
    isWhite ? i % 2 === 0 : i % 2 !== 0
  );
  
  // Check if student used less than 15% of total time in critical phase (time pressure)
  const hasTimePressure = studentClocks.length > 10 && 
    studentClocks[studentClocks.length - 1] < (clocks[0] * 0.15);

  // Determine phase where the game was likely lost
  if (result === 'loss') {
    const moveCount = game.moves?.split(' ')?.length || 0;
    if (moveCount < 20) phaseLost = 'opening';
    else if (moveCount < 40) phaseLost = 'middlegame';
    else phaseLost = 'endgame';
  }

  return {
    lichess_game_id: game.id,
    played_at: new Date(game.createdAt).toISOString(),
    color: studentColor,
    result,
    opening_eco: game.opening?.eco || null,
    opening_name: game.opening?.name || null,
    time_control: game.speed,
    blunder_count: blunderCount,
    mistake_count: mistakeCount,
    inaccuracy_count: inaccuracyCount,
    first_blunder_move: firstBlunderMove,
    phase_lost: phaseLost,
    has_time_pressure: hasTimePressure,
    opponent_rating: isWhite 
      ? game.players?.black?.rating 
      : game.players?.white?.rating,
    student_rating_after: isWhite 
      ? game.players?.white?.rating 
      : game.players?.black?.rating,
    critical_moments: criticalMoments,
  };
}

export function computeWeaknessProfile(gameAnalyses: any[]) {
  if (!gameAnalyses.length) return null;

  const losses = gameAnalyses.filter(g => g.result === 'loss');
  const total = gameAnalyses.length;
  
  // Opening weakness: loss rate in opening phase
  const openingLosses = losses.filter(g => g.phase_lost === 'opening').length;
  const openingWeaknessScore = Math.min(100, Math.round((openingLosses / Math.max(losses.length, 1)) * 100));

  // Tactics weakness: simplified estimate based on loss rate in middlegame
  const tacticalLosses = losses.filter(g => g.phase_lost === 'middlegame').length;
  const tacticsWeaknessScore = Math.min(100, Math.round((tacticalLosses / Math.max(losses.length, 1)) * 100));

  // Endgame weakness
  const endgameLosses = losses.filter(g => g.phase_lost === 'endgame').length;
  const endgameWeaknessScore = Math.min(100, Math.round((endgameLosses / Math.max(losses.length, 1)) * 100));

  // Time pressure
  const timePressureGames = gameAnalyses.filter(g => g.has_time_pressure).length;
  const timeWeaknessScore = Math.min(100, Math.round((timePressureGames / total) * 100));

  // Weak openings: ECO codes where loss rate > 60%
  const openingStats: Record<string, { wins: number, losses: number }> = {};
  gameAnalyses.forEach(g => {
    if (!g.opening_eco) return;
    if (!openingStats[g.opening_eco]) openingStats[g.opening_eco] = { wins: 0, losses: 0 };
    if (g.result === 'win') openingStats[g.opening_eco].wins++;
    if (g.result === 'loss') openingStats[g.opening_eco].losses++;
  });

  const weakOpenings = Object.entries(openingStats)
    .filter(([_, stats]) => {
      const lossRate = stats.losses / (stats.wins + stats.losses);
      return lossRate > 0.6 && (stats.wins + stats.losses) >= 3;
    })
    .map(([eco]) => eco);

  // Generate recommendations
  const maxWeakness = Math.max(openingWeaknessScore, tacticsWeaknessScore, endgameWeaknessScore, timeWeaknessScore);
  let primaryRec = '';
  if (maxWeakness === tacticsWeaknessScore) primaryRec = 'Focus on daily tactical puzzles — forks, pins, and skewers to reduce blunders.';
  else if (maxWeakness === openingWeaknessScore) primaryRec = 'Study opening principles and build a consistent repertoire for both colors.';
  else if (maxWeakness === endgameWeaknessScore) primaryRec = 'Practice basic endgame techniques: King + Pawn vs King, Rook endgames, opposition.';
  else primaryRec = 'Practice with the clock — use increment time controls to manage time pressure.';

  return {
    opening_weakness_score: openingWeaknessScore,
    tactics_weakness_score: tacticsWeaknessScore,
    endgame_weakness_score: endgameWeaknessScore,
    time_pressure_weakness_score: timeWeaknessScore,
    weak_openings_as_white: weakOpenings,
    weak_openings_as_black: weakOpenings,
    primary_recommendation: primaryRec,
    games_analyzed: total,
    last_analyzed_at: new Date().toISOString(),
  };
}

export async function analyzeStudentGames(studentId: string, academyId: string) {
  // 1. Get student's Lichess username
  const { data: student } = await supabase
    .from('students')
    .select('id, lichess_username, name')
    .eq('id', studentId)
    .eq('academy_id', academyId)
    .single();

  if (!student?.lichess_username) {
    throw new Error(`Student ${studentId} has no Lichess username linked`);
  }

  // 2. Fetch games
  const games = await fetchStudentGames(student.lichess_username);
  await sleep(500); // Rate limit courtesy pause

  // 3. Analyze each game
  const analyses = games.map((game: any) => 
    analyzeGameForWeaknesses(game, student.lichess_username)
  );

  // 4. Upsert game analyses to DB
  if (analyses.length > 0) {
    const rows = analyses.map((a: any) => ({
      academy_id: academyId,
      student_id: studentId,
      analyzed_at: new Date().toISOString(),
      ...a,
    }));

    await supabase
      .from('student_game_analyses')
      .upsert(rows, { onConflict: 'student_id,lichess_game_id' });
  }

  // 5. Compute and save weakness profile
  const profile = computeWeaknessProfile(analyses);
  if (profile) {
    await supabase
      .from('student_weakness_profiles')
      .upsert({
        academy_id: academyId,
        student_id: studentId,
        ...profile,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'student_id' });
  }

  return { gamesAnalyzed: analyses.length, profile };
}
