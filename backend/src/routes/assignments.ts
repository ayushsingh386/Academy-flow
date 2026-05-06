import { Router, Response } from 'express';
import { AuthRequest, requireAuth, requireRole } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

// ─── GET all assignments for the academy ───────────────────────────────────
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { batch_id, student_id, type } = req.query;

    let query = req.supabase!
      .from('assignments')
      .select(`
        *,
        batches(name),
        coaches(name),
        students(name)
      `)
      .eq('academy_id', academyId)
      .order('created_at', { ascending: false });

    if (batch_id) query = query.eq('batch_id', batch_id as string);
    if (student_id) query = query.eq('student_id', student_id as string);
    if (type) query = query.eq('assignment_type', type as string);

    const { data, error } = await query;
    if (error) throw error;
    sendSuccess(res, data, 'Assignments retrieved');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to fetch assignments', 500);
  }
});

// ─── GET single assignment with completions ────────────────────────────────
router.get('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const id = req.params.id as string;

    const { data, error } = await req.supabase!
      .from('assignments')
      .select(`
        *,
        batches(name),
        coaches(name),
        students(name),
        assignment_completions(
          id, student_id, completed_at, coach_notes, score,
          students(name)
        )
      `)
      .match({ id, academy_id: academyId })
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Assignment not found', 404);
    sendSuccess(res, data, 'Assignment retrieved');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to fetch assignment', 500);
  }
});

// ─── POST create assignment ────────────────────────────────────────────────
router.post('/', requireAuth, requireRole(['Admin', 'Coach']), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const {
      title, description, assignment_type, batch_id, student_id,
      coach_id, due_date, resource_url, pgn_content
    } = req.body as {
      title: string; description?: string; assignment_type?: string;
      batch_id?: string; student_id?: string; coach_id?: string;
      due_date?: string; resource_url?: string; pgn_content?: string;
    };

    if (!title?.trim()) return sendError(res, 'Title is required', 400);

    const VALID_TYPES = ['puzzle', 'opening', 'endgame', 'game_analysis', 'video', 'pgn'];
    if (assignment_type && !VALID_TYPES.includes(assignment_type)) {
      return sendError(res, `Invalid type. Must be one of: ${VALID_TYPES.join(', ')}`, 400);
    }

    const { data, error } = await req.supabase!
      .from('assignments')
      .insert([{
        academy_id: academyId,
        title: title.trim().slice(0, 200),
        description: description?.trim().slice(0, 2000),
        assignment_type: assignment_type || 'puzzle',
        batch_id: batch_id || null,
        student_id: student_id || null,
        coach_id: coach_id || null,
        due_date: due_date || null,
        resource_url: resource_url?.trim() || null,
        pgn_content: pgn_content?.trim() || null,
        is_published: true,
      }])
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Assignment created');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to create assignment', 500);
  }
});

// ─── PUT update assignment ─────────────────────────────────────────────────
router.put('/:id', requireAuth, requireRole(['Admin', 'Coach']), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const id = req.params.id as string;

    const ALLOWED = ['title', 'description', 'assignment_type', 'batch_id', 'student_id',
      'coach_id', 'due_date', 'resource_url', 'pgn_content', 'is_published'];

    const updates: Record<string, unknown> = {};
    for (const key of ALLOWED) {
      if (key in req.body) updates[key] = req.body[key];
    }
    updates.updated_at = new Date().toISOString();

    const { data, error } = await req.supabase!
      .from('assignments')
      .update(updates)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Assignment not found', 404);
    sendSuccess(res, data, 'Assignment updated');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to update assignment', 500);
  }
});

// ─── DELETE assignment ─────────────────────────────────────────────────────
router.delete('/:id', requireAuth, requireRole(['Admin']), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const id = req.params.id as string;

    const { error } = await req.supabase!
      .from('assignments')
      .delete()
      .match({ id, academy_id: academyId });

    if (error) throw error;
    sendSuccess(res, null, 'Assignment deleted');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to delete assignment', 500);
  }
});

// ─── POST mark student completion ──────────────────────────────────────────
router.post('/:id/complete/:studentId', requireAuth, requireRole(['Admin', 'Coach']), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const assignmentId = req.params.id as string;
    const studentId = req.params.studentId as string;
    const { coach_notes, score } = req.body as { coach_notes?: string; score?: number };

    // Upsert completion record
    const { data, error } = await req.supabase!
      .from('assignment_completions')
      .upsert([{
        assignment_id: assignmentId,
        student_id: studentId,
        academy_id: academyId,
        completed_at: new Date().toISOString(),
        coach_notes: coach_notes?.trim() || null,
        score: score ?? null,
      }], { onConflict: 'assignment_id,student_id' })
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Completion recorded');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to mark completion', 500);
  }
});

// ─── DELETE unmark completion ──────────────────────────────────────────────
router.delete('/:id/complete/:studentId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const assignmentId = req.params.id as string;
    const studentId = req.params.studentId as string;

    const { error } = await req.supabase!
      .from('assignment_completions')
      .delete()
      .match({ assignment_id: assignmentId, student_id: studentId, academy_id: academyId });

    if (error) throw error;
    sendSuccess(res, null, 'Completion removed');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to remove completion', 500);
  }
});

// ─── GET all completions (useful for parent portal) ────────────────────────
router.get('/completions/all', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('assignment_completions')
      .select('assignment_id, student_id, completed_at')
      .eq('academy_id', academyId);

    if (error) throw error;
    sendSuccess(res, data, 'All completions retrieved');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to fetch completions', 500);
  }
});

export default router;

