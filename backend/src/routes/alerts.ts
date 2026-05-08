import { Router } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

// GET all active alerts (Tenant isolated)
router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { academyId } = req;
    if (!academyId) return sendError(res, "Academy context is missing", 400);

    const { data: alerts, error } = await req.supabase!
      .from('alerts')
      .select('*')
      .eq('academy_id', academyId)
      .eq('is_resolved', false)
      .order('created_at', { ascending: false });

    if (error) throw error;
    sendSuccess(res, alerts, 'Active alerts retrieved successfully');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// RESOLVE an alert
router.patch('/:id/resolve', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { academyId } = req;

    const { data: alert, error } = await req.supabase!
      .from('alerts')
      .update({ is_resolved: true, updated_at: new Date().toISOString() })
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    if (!alert) return sendError(res, 'Alert not found or access denied', 404);

    sendSuccess(res, alert, 'Alert marked as resolved');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

export default router;

