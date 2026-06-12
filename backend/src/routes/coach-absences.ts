import express, { Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';
import { supabase as supabaseAdmin } from '../config/supabase';

const router = express.Router();

// ── GET /coach-absences ──────────────────────────────────────
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data, error } = await supabaseAdmin
      .from('coach_absences')
      .select('*, coaches!coach_absences_coach_id_fkey(name, email), coaches!coach_absences_substitute_coach_id_fkey(name)')
      .eq('academy_id', academyId)
      .order('absence_date', { ascending: false });
    if (error) throw error;
    sendSuccess(res, data, 'Coach absences retrieved');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// ── POST /coach-absences — report absence ────────────────────
router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { coach_id, absence_date, reason, substitute_coach_id, notify_students, notes } = req.body;
    const { academyId } = req;

    if (!coach_id || !absence_date) {
      return sendError(res, 'coach_id and absence_date are required', 400);
    }

    const { data, error } = await supabaseAdmin
      .from('coach_absences')
      .insert([{
        coach_id, absence_date, reason,
        substitute_coach_id: substitute_coach_id || null,
        notify_students: notify_students || false,
        notes,
        academy_id: academyId
      }])
      .select()
      .single();

    if (error) throw error;

    // Log alert if no substitute assigned
    if (!substitute_coach_id) {
      try {
        await supabaseAdmin.from('alerts').insert([{
          academy_id: academyId,
          title: 'Coach Absence — No Substitute',
          message: `A coach has reported absence for ${absence_date} with no substitute assigned. Immediate action required.`,
          alert_type: 'COACH_ABSENCE',
          priority: 'high'
         }]);
      } catch { /* non-blocking */ }
    }

    sendSuccess(res, data, 'Coach absence recorded', 201);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// ── PATCH /coach-absences/:id — update absence record ────────
router.patch('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const allowed = ['reason', 'substitute_coach_id', 'notified', 'notes'];
    const updates: Record<string, any> = {};
    allowed.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    const { data, error } = await supabaseAdmin
      .from('coach_absences')
      .update(updates)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Absence updated');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;

