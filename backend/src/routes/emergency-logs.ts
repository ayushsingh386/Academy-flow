import express, { Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import { sendSuccess, sendError } from '../utils/response';

const router = express.Router();

// ── GET /emergency-logs ──────────────────────────────────────
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { status } = req.query;

    let query = req.supabase!
      .from('emergency_logs')
      .select('*')
      .eq('academy_id', academyId)
      .order('created_at', { ascending: false });

    if (status) query = query.eq('status', status as string);

    const { data, error } = await query;
    if (error) throw error;
    sendSuccess(res, data, 'Emergency logs retrieved');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// ── POST /emergency-logs — create log ────────────────────────
router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { type, description, priority, affected_entity } = req.body;
    const { academyId, user } = req;

    if (!type || !description) {
      return sendError(res, 'type and description are required', 400);
    }

    const { data, error } = await req.supabase!
      .from('emergency_logs')
      .insert([{
        type, description,
        priority: priority || 'Medium',
        affected_entity,
        academy_id: academyId,
        created_by: user?.id,
        status: 'open'
      }])
      .select()
      .single();

    if (error) throw error;

    // Push high-priority emergencies to the alerts table
    if (priority === 'High') {
      try {
        await req.supabase!.from('alerts').insert([{
          academy_id: academyId,
          title: `⚠️ Emergency: ${type.replace('_', ' ')}`,
          message: description.substring(0, 200),
          alert_type: 'EMERGENCY',
          priority: 'high'
        }]);
      } catch { /* non-blocking */ }
    }

    sendSuccess(res, data, 'Emergency log created', 201);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// ── PATCH /emergency-logs/:id — resolve or update ────────────
router.patch('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { status, resolution_notes, assigned_to } = req.body;

    const updates: Record<string, any> = { updated_at: new Date().toISOString() };
    if (status) updates.status = status;
    if (resolution_notes) updates.resolution_notes = resolution_notes;
    if (assigned_to) updates.assigned_to = assigned_to;
    if (status === 'resolved') updates.resolved_at = new Date().toISOString();

    const { data, error } = await req.supabase!
      .from('emergency_logs')
      .update(updates)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Emergency log updated');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// ── GET /emergency-logs/open-count — for dashboard badge ─────
router.get('/open-count', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { count, error } = await req.supabase!
      .from('emergency_logs')
      .select('*', { count: 'exact', head: true })
      .eq('academy_id', academyId)
      .eq('status', 'open');

    if (error) throw error;
    sendSuccess(res, { count: count || 0 }, 'Open emergency count');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

export default router;

