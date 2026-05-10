import express, { Response } from 'express';
import { tenantGuard } from '../middleware/tenant-guard';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import { analyzeStudentGames } from '../services/lichessAnalyticsService';
import { assignWeeklyPuzzles } from '../services/puzzleAssignmentService';
import { supabase } from '../config/supabase';
import { sendSuccess, sendError } from '../utils/response';

const router = express.Router();

// Apply tenantGuard and requireAuth to all routes in this router
router.use(tenantGuard as any);
router.use(requireAuth as any);

/**
 * GET /api/chess/student/:studentId/profile
 */
router.get('/student/:studentId/profile', async (req: AuthRequest, res: Response) => {
  try {
    const { studentId } = req.params;
    const academyId = req.academyId as string;

    const { data, error } = await supabase
      .from('student_weakness_profiles')
      .select('*')
      .eq('student_id', studentId)
      .eq('academy_id', academyId)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    
    sendSuccess(res, data || { message: 'No profile found' });
  } catch (err: any) {
    console.error('[ChessAnalytics Profile]', err);
    sendError(res, err.message);
  }
});

/**
 * POST /api/chess/student/:studentId/analyze
 */
router.post('/student/:studentId/analyze', requireRole('COACH'), async (req: AuthRequest, res: Response) => {
  try {
    const studentId = req.params.studentId as string;
    const academyId = req.academyId as string;
    
    analyzeStudentGames(studentId, academyId)
      .catch((err: Error) => console.error(`[Async Analysis Error for ${studentId}]:`, err.message));

    sendSuccess(res, { message: 'Analysis started in background' });
  } catch (err: any) {
    console.error('[ChessAnalytics Analyze]', err);
    sendError(res, err.message);
  }
});

/**
 * POST /api/chess/student/:studentId/puzzles/assign
 */
router.post('/student/:studentId/puzzles/assign', requireRole('COACH'), async (req: AuthRequest, res: Response) => {
  try {
    const studentId = req.params.studentId as string;
    const academyId = req.academyId as string;
    const userId = (req.user as any)?.id;
    
    const result = await assignWeeklyPuzzles(studentId, academyId, userId);
    sendSuccess(res, result);
  } catch (err: any) {
    console.error('[ChessAnalytics Puzzles Assign]', err);
    sendError(res, err.message);
  }
});

/**
 * GET /api/chess-analytics/student/:studentId/analyses
 */
router.get('/student/:studentId/analyses', async (req: AuthRequest, res: Response) => {
  try {
    const studentId = req.params.studentId as string;
    const academyId = req.academyId as string;
    const limit = req.query.limit ? Number(req.query.limit) : 10;

    const { data, error } = await supabase
      .from('student_game_analyses')
      .select('*')
      .eq('student_id', studentId)
      .eq('academy_id', academyId)
      .order('analyzed_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    sendSuccess(res, data);
  } catch (err: any) {
    console.error('[ChessAnalytics Analyses]', err);
    sendError(res, err.message);
  }
});

/**
 * GET /api/chess/student/:studentId/puzzles
 */
router.get('/student/:studentId/puzzles', async (req: AuthRequest, res: Response) => {
  try {
    const studentId = req.params.studentId as string;
    const academyId = req.academyId as string;
    const { status } = req.query;

    let query = supabase
      .from('puzzle_assignments')
      .select('*')
      .eq('student_id', studentId)
      .eq('academy_id', academyId);

    if (status) {
      query = query.eq('status', status as string);
    }

    const { data, error } = await query.order('assigned_at', { ascending: false });

    if (error) throw error;
    sendSuccess(res, data);
  } catch (err: any) {
    console.error('[ChessAnalytics Puzzles GET]', err);
    sendError(res, err.message);
  }
});

/**
 * PATCH /api/chess/puzzles/:puzzleId/complete
 */
router.patch('/puzzles/:puzzleId/complete', async (req: AuthRequest, res: Response) => {
  try {
    const puzzleId = req.params.puzzleId as string;
    const academyId = req.academyId as string;
    const { solved_correctly, time_taken_seconds, hint_used, attempts } = req.body;
    
    const { data, error } = await supabase
      .from('puzzle_assignments')
      .update({
        status: solved_correctly ? 'completed' : 'failed',
        solved_at: new Date().toISOString(),
        time_taken_seconds,
        hint_used,
        attempts
      })
      .eq('id', puzzleId)
      .eq('academy_id', academyId)
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data);
  } catch (err: any) {
    console.error('[ChessAnalytics Puzzles PATCH]', err);
    sendError(res, err.message);
  }
});

export default router;
