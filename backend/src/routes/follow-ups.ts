import express, { Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';
import { trackActivity } from './activities';
import { supabase as serviceSupabase } from '../config/supabase';

const router = express.Router();

// ── GET /follow-ups?lead_id=xxx ──────────────────────────────
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { lead_id } = req.query;

    let query = req.supabase!
      .from('follow_ups')
      .select('*')
      .eq('academy_id', academyId)
      .order('scheduled_at', { ascending: true });

    if (lead_id) query = query.eq('lead_id', lead_id as string);

    const { data, error } = await query;
    if (error) throw error;
    sendSuccess(res, data, 'Follow-ups retrieved');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// ── POST /follow-ups — create manual follow-up ───────────────
router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { lead_id, scheduled_at, notes, attempt_number } = req.body;
    const { academyId, user } = req;

    if (!academyId) return sendError(res, 'Academy context required', 400);
    if (!lead_id || !scheduled_at) {
      return sendError(res, 'lead_id and scheduled_at are required', 400);
    }

    // Verify lead ownership before using service client
    const { data: leadCheck } = await serviceSupabase
      .from('leads')
      .select('id')
      .match({ id: lead_id, academy_id: academyId })
      .single();

    if (!leadCheck) return sendError(res, 'Access denied for this lead', 403);

    const { data, error } = await serviceSupabase
      .from('follow_ups')
      .insert([{
        lead_id, scheduled_at, notes,
        attempt_number: attempt_number || 1,
        academy_id: academyId,
        created_by: user?.id,
        status: 'pending'
      }])
      .select()
      .single();

    if (error) {
      console.error('[Manual Follow-up DB Error]', error);
      throw error;
    }

    await trackActivity(serviceSupabase, academyId as string, lead_id as string, 'FOLLOW_UP_SCHEDULED',
      `Follow-up #${attempt_number || 1} scheduled for ${new Date(scheduled_at).toLocaleDateString('en-IN')}. ${notes || ''}`,
      user?.id);

    sendSuccess(res, data, 'Follow-up created', 201);
  } catch (err: any) {
    console.error('[Manual Follow-up Route Error]', err);
    sendError(res, err.message || 'Failed to create follow-up', 500);
  }
});

// ── POST /follow-ups/auto — auto-schedule retry series for CNR leads ──
router.post('/auto', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { lead_id } = req.body;
    const { academyId, user } = req;
    
    if (!academyId) return sendError(res, 'Academy context required', 400);
    if (!lead_id) return sendError(res, 'lead_id is required', 400);

    // Verify lead belongs to academy
    const { data: lead, error: leadError } = await serviceSupabase
      .from('leads')
      .select('id')
      .match({ id: lead_id, academy_id: academyId })
      .single();
    
    if (leadError || !lead) {
      console.warn(`[Auto Follow-up Security] User ${user?.id} access denied for lead ${lead_id}`);
      return sendError(res, 'Lead not found or access denied', 404);
    }

    // Standard CNR (Call Not Received) retry schedule: +2, +5, +7, +20 days
    const retryDays = [2, 5, 7, 20];
    const now = new Date();

    const inserts = retryDays.map((days, i) => {
      const dt = new Date(now);
      dt.setDate(dt.getDate() + days);
      return {
        lead_id,
        academy_id: academyId,
        scheduled_at: dt.toISOString(),
        attempt_number: i + 1,
        status: 'pending',
        notes: `Auto-retry attempt ${i + 1} — Call Not Received workflow`,
        created_by: user?.id
      };
    });

    console.log('[Auto Follow-up Inserts]', inserts);
    const { data, error } = await serviceSupabase
      .from('follow_ups')
      .insert(inserts)
      .select();

    if (error) {
      console.error('[Auto Follow-up DB Error]', error);
      throw error;
    }

    await trackActivity(serviceSupabase, academyId as string, lead_id as string, 'FOLLOW_UP_SCHEDULED',
      'Auto follow-up series created: Day 2, 5, 7, 20 (Call Not Received workflow)',
      user?.id);

    sendSuccess(res, data, '4 follow-up reminders scheduled (Day 2, 5, 7, 20)', 201);
  } catch (err: any) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Auto Follow-up 500 Error Details]', {
      message,
      academyId: req.academyId,
      userId: req.user?.id,
      lead_id: req.body.lead_id,
      error: err
    });
    sendError(res, message, 500);
  }
});

// ── PATCH /follow-ups/:id — update status/outcome ─────────────
router.patch('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status, outcome, notes } = req.body;
    const { academyId } = req;

    const updates: Record<string, any> = { updated_at: new Date().toISOString() };
    if (status) updates.status = status;
    if (outcome) updates.outcome = outcome;
    if (notes !== undefined) updates.notes = notes;

    const { data, error } = await serviceSupabase
      .from('follow_ups')
      .update(updates)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Follow-up not found', 404);

    sendSuccess(res, data, 'Follow-up updated');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// ── GET /follow-ups/pending — all pending overdue follow-ups ──
router.get('/pending', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;

    const { data, error } = await serviceSupabase
      .from('follow_ups')
      .select('*, leads(student_name, parent_name, phone, call_status)')
      .eq('academy_id', academyId)
      .in('status', ['pending', 'overdue'])
      .order('scheduled_at', { ascending: true });

    if (error) throw error;
    sendSuccess(res, data, 'Pending follow-ups retrieved');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;

