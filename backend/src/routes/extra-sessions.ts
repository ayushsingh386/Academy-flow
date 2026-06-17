import express, { Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import { sendSuccess, sendError } from '../utils/response';

const router = express.Router();

// ── GET /extra-sessions ──────────────────────────────────────
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { student_id, status } = req.query;

    let query = req.supabase!
      .from('extra_sessions')
      .select('*, students(name), coaches(name), batches(name)')
      .eq('academy_id', academyId)
      .order('scheduled_at', { ascending: true });

    if (student_id) query = query.eq('student_id', student_id as string);
    if (status) query = query.eq('status', status as string);

    const { data, error } = await query;
    if (error) throw error;
    sendSuccess(res, data, 'Extra sessions retrieved');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// ── POST /extra-sessions — schedule makeup class ─────────────
router.post('/', requireAuth, requireRole('COACH'), async (req: AuthRequest, res: Response) => {
  try {
    const { student_id, coach_id, batch_id, scheduled_at, duration_minutes, reason, notes, meeting_link } = req.body;
    const { academyId } = req;

    if (!student_id || !scheduled_at) {
      return sendError(res, 'student_id and scheduled_at are required', 400);
    }

    const { data, error } = await req.supabase!
      .from('extra_sessions')
      .insert([{
        student_id, coach_id: coach_id || null,
        batch_id: batch_id || null,
        scheduled_at,
        duration_minutes: duration_minutes || 60,
        reason: reason || 'MAKEUP',
        notes, meeting_link,
        academy_id: academyId,
        status: 'SCHEDULED'
      }])
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Extra session scheduled', 201);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// ── PATCH /extra-sessions/:id — update status ────────────────
router.patch('/:id', requireAuth, requireRole('COACH'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const allowed = ['status', 'notes', 'coach_id', 'scheduled_at', 'meeting_link'];
    const updates: Record<string, any> = { updated_at: new Date().toISOString() };
    allowed.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    const { data, error } = await req.supabase!
      .from('extra_sessions')
      .update(updates)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Extra session updated');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// ── DELETE /extra-sessions/:id ───────────────────────────────
router.delete('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { error } = await req.supabase!
      .from('extra_sessions')
      .delete()
      .match({ id, academy_id: academyId });
    if (error) throw error;
    sendSuccess(res, null, 'Extra session cancelled');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;

