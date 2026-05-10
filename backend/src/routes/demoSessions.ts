// ======================================================================
// backend/src/routes/demoSessions.ts
//
// PURPOSE: Full demo lifecycle -- book, view, record outcome, cancel.
//
// ROUTE PREFIX: /api/demo-sessions  (registered in index.ts)
// DOES NOT CONFLICT: Existing /api/demos route handles the legacy
//   'demos' table. This route targets the new 'demo_sessions' table
//   created in the Phase 1 migration.
//
// CANCELLATION SAFETY:
//   Cancel order: demo row first -> slot release via RPC.
//   If slot release fails, it is logged as a recoverable inconsistency.
//   The demo is already marked cancelled from the user's perspective.
//
// OUTCOME IDEMPOTENCY:
//   If the same outcome is POSTed twice (double-click), the handler
//   detects demo_outcome === outcome and returns {idempotent:true}
//   without re-queuing automation tasks.
//
// MEETING LINK:
//   Generated asynchronously AFTER the 201 response is sent.
//   Typical latency: Jitsi=0ms (generated locally), Google Meet=1-3s.
// ======================================================================

import { Router, Response }         from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { requireRole }              from '../middleware/require-role';
import { sendSuccess, sendError }   from '../utils/response';
import { generateMeetingLink }      from '../services/meetingLinkService';
import { supabase }                 from '../config/supabase';

const router = Router();

// Helper: call release_demo_slot RPC and swallow errors (fire-and-forget)
async function releaseSlot(slotId: string, context?: string): Promise<void> {
  try {
    await supabase.rpc('release_demo_slot', { p_slot_id: slotId });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[releaseSlot] ${context ?? ''} slotId=${slotId}:`, msg);
  }
}

// -- POST /api/demo-sessions/book ---------------------------------------
// Books a slot and creates a demo session. Returns in <200ms.
// Meeting link is populated in background after response is sent.
router.post(
  '/book',
  requireAuth,
  requireRole('SALES'),
  async (req: AuthRequest, res: Response) => {
    try {
      const {
        lead_id, slot_id, slot_version,
        coach_id, student_name, student_age,
        student_current_level, student_goals,
        preferred_language, parent_name,
        parent_phone, parent_email,
        special_notes, meeting_platform,
      } = req.body;

      if (!lead_id || !slot_id) {
        return sendError(res, 'lead_id and slot_id are required', 400);
      }

      const academyId = req.academyId as string;
      if (!academyId) return sendError(res, 'Academy not resolved', 403);

      // Step 1: Atomically book the slot (DB-level optimistic lock)
      // book_demo_slot acquires FOR UPDATE NOWAIT, checks version,
      // sets slot_status='booked'. Returns JSONB success/error fields.
      const { data: lockResult, error: lockError } = await supabase
        .rpc('book_demo_slot', {
          p_slot_id:          slot_id,
          p_lead_id:          lead_id,
          p_expected_version: slot_version ?? 1,
        });

      if (lockError) {
        console.error('[DemoBook] RPC error:', lockError.message);
        return sendError(res, 'Booking system error. Please retry.', 500);
      }
      if (!(lockResult as any)?.success) {
        return sendError(res, (lockResult as any)?.message ?? 'Slot unavailable.', 409);
      }

      // Step 2: Fetch slot details for scheduled_at
      const { data: slot, error: slotErr } = await supabase
        .from('coach_available_slots')
        .select('slot_start, slot_end, coach_id')
        .eq('id', slot_id)
        .single();

      if (slotErr || !slot) {
        await releaseSlot(slot_id, '[DemoBook] slot read failed');
        return sendError(res, 'Could not read slot details. Booking released.', 500);
      }

      // Step 3: Create demo session
      const { data: demo, error: demoErr } = await supabase
        .from('demo_sessions')
        .insert({
          academy_id:           academyId,
          lead_id,
          coach_id:             coach_id ?? slot.coach_id,
          slot_id,
          scheduled_at:         slot.slot_start,
          duration_minutes:     30,
          meeting_platform:     meeting_platform ?? 'google_meet',
          status:               'scheduled',
          student_name,
          student_age,
          student_current_level,
          student_goals,
          preferred_language,
          parent_name,
          parent_phone,
          parent_email,
          special_notes,
          created_by:           (req.user as any)?.id,
        })
        .select()
        .single();

      if (demoErr || !demo) {
        await releaseSlot(slot_id, '[DemoBook] demo insert failed');
        console.error('[DemoBook] Demo insert failed:', demoErr?.message);
        return sendError(res, 'Failed to create demo session.', 500);
      }

      // Step 4: Generate meeting link in background (non-blocking)
      generateMeetingLink(demo as any)
        .then(meetingInfo =>
          supabase.from('demo_sessions').update(meetingInfo).eq('id', demo.id)
        )
        .catch((e: Error) => console.error('[DemoBook] Meeting link error:', e.message));

      // Step 5: Advance lead stage
      await supabase
        .from('leads')
        .update({ stage: 'demo_scheduled', updated_at: new Date().toISOString() })
        .eq('id', lead_id)
        .eq('academy_id', academyId);

      return sendSuccess(res, {
        demo_id:          demo.id,
        scheduled_at:     demo.scheduled_at,
        meeting_platform: demo.meeting_platform,
        message: 'Demo booked. Meeting link will be ready within 30 seconds.',
      }, 'Demo booked successfully', 201);

    } catch (err: any) {
      console.error('[DemoBook] Unexpected error:', err.message);
      sendError(res, err.message);
    }
  }
);

// -- GET /api/demo-sessions --------------------------------------------
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const {
      status, coach_id, date_from, date_to,
      limit = '50', offset = '0',
    } = req.query as Record<string, string>;

    const lim = Math.min(Number(limit), 100);
    const off = Number(offset);

    let query = supabase
      .from('demo_sessions')
      .select(`
        id, scheduled_at, status, demo_outcome,
        student_name, student_current_level,
        parent_name, parent_phone,
        meeting_link, meeting_platform, created_at,
        lead:leads!lead_id(id, name, source),
        coach:users!coach_id(id, full_name),
        feedback:demo_feedback(parent_rating, would_enroll, coach_conversion_confidence)
      `, { count: 'exact' })
      .eq('academy_id', req.academyId as string)
      .order('scheduled_at', { ascending: false })
      .range(off, off + lim - 1);

    if (status)   query = query.eq('status', status);
    if (coach_id) query = query.eq('coach_id', coach_id);
    if (date_from) query = query.gte('scheduled_at', date_from);
    if (date_to)   query = query.lte('scheduled_at', date_to);

    const { data, error, count } = await query;
    if (error) throw error;

    sendSuccess(res, { demos: data ?? [], total: count, limit: lim, offset: off });
  } catch (err: any) {
    sendError(res, err.message);
  }
});

// -- GET /api/demo-sessions/:id ----------------------------------------
router.get('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { data, error } = await supabase
      .from('demo_sessions')
      .select(`
        *,
        lead:leads!lead_id(*),
        coach:users!coach_id(id, full_name, expertise_level, languages, avg_demo_rating),
        feedback:demo_feedback(*)
      `)
      .eq('id', req.params.id)
      .eq('academy_id', req.academyId as string)
      .single();

    if (error) return sendError(res, 'Demo session not found', 404);
    sendSuccess(res, data);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

// -- PATCH /api/demo-sessions/:id/outcome ------------------------------
// Record demo result. Idempotent -- safe to call twice with same outcome.
router.patch(
  '/:id/outcome',
  requireAuth,
  requireRole('COACH'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { outcome, notes, follow_up_scheduled_at } = req.body;

      const validOutcomes = ['enrolled', 'follow_up', 'not_interested', 'no_show', 'rescheduled'] as const;
      if (!validOutcomes.includes(outcome)) {
        return sendError(res, `outcome must be one of: ${validOutcomes.join(', ')}`, 400);
      }

      const { data: demo, error: fetchErr } = await supabase
        .from('demo_sessions')
        .select('id, lead_id, status, demo_outcome, student_name, parent_phone, student_current_level, coach_id')
        .eq('id', req.params.id)
        .eq('academy_id', req.academyId as string)
        .single();

      if (fetchErr || !demo) return sendError(res, 'Demo session not found', 404);

      // Idempotency guard: same outcome already set -> return success without re-queuing
      if (demo.demo_outcome === outcome) {
        return sendSuccess(res, { outcome, idempotent: true }, 'Outcome already recorded');
      }

      const { error: updateErr } = await supabase
        .from('demo_sessions')
        .update({
          demo_outcome:           outcome,
          outcome_notes:          notes,
          outcome_recorded_at:    new Date().toISOString(),
          status:                 outcome === 'no_show' ? 'no_show' : 'completed',
          follow_up_scheduled_at: follow_up_scheduled_at ?? null,
          updated_at:             new Date().toISOString(),
        })
        .eq('id', req.params.id)
        .eq('academy_id', req.academyId as string);

      if (updateErr) throw updateErr;

      // Sync lead stage
      const stageMap: Record<string, string> = {
        enrolled:       'converted',
        follow_up:      'demo_follow_up',
        not_interested: 'lost',
        no_show:        'demo_no_show',
      };
      if (stageMap[outcome]) {
        await supabase
          .from('leads')
          .update({ stage: stageMap[outcome] })
          .eq('id', demo.lead_id)
          .eq('academy_id', req.academyId as string);
      }

      // Queue post-demo automations non-blocking
      queuePostDemoAutomations(demo as any, outcome, req.academyId as string)
        .catch((e: Error) => console.error('[DemoOutcome] Queue error:', e.message));

      sendSuccess(res, { outcome }, 'Outcome recorded');
    } catch (err: any) {
      sendError(res, err.message);
    }
  }
);

// -- PATCH /api/demo-sessions/:id/cancel --------------------------------
// Cancels a demo. Releases the slot via DB RPC. Idempotent.
router.patch(
  '/:id/cancel',
  requireAuth,
  requireRole('SALES'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { reason } = req.body;

      const { data: demo, error: fetchErr } = await supabase
        .from('demo_sessions')
        .select('slot_id, status')
        .eq('id', req.params.id)
        .eq('academy_id', req.academyId as string)
        .single();

      if (fetchErr || !demo) return sendError(res, 'Demo session not found', 404);

      if (demo.status === 'cancelled') {
        return sendSuccess(res, { idempotent: true }, 'Already cancelled');
      }

      // Step (a): Mark demo cancelled -- source of truth for user-visible state
      const { error: cancelErr } = await supabase
        .from('demo_sessions')
        .update({
          status:              'cancelled',
          cancellation_reason: reason,
          cancelled_by:        (req.user as any)?.id,
          updated_at:          new Date().toISOString(),
        })
        .eq('id', req.params.id)
        .eq('academy_id', req.academyId as string);

      if (cancelErr) throw cancelErr;

      // Step (b): Release the slot. If it fails, demo is already cancelled.
      // Slot stays "booked" without a live demo reference -- recoverable via admin UI.
      if (demo.slot_id) {
        await releaseSlot(demo.slot_id as string, '[DemoCancel]');
      }

      sendSuccess(res, null, 'Demo cancelled');
    } catch (err: any) {
      sendError(res, err.message);
    }
  }
);

// -- PATCH /api/demo-sessions/:id/reschedule ----------------------------
router.patch(
  '/:id/reschedule',
  requireAuth,
  requireRole('SALES'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { new_slot_id, new_slot_version } = req.body;
      if (!new_slot_id) return sendError(res, 'new_slot_id is required', 400);

      const academyId = req.academyId as string;

      const { data: current, error: fetchErr } = await supabase
        .from('demo_sessions')
        .select('*')
        .eq('id', req.params.id)
        .eq('academy_id', academyId)
        .single();

      if (fetchErr || !current) return sendError(res, 'Demo session not found', 404);
      if (current.status === 'cancelled') return sendError(res, 'Cannot reschedule a cancelled demo', 409);

      // Book the new slot atomically
      const { data: lockResult, error: lockErr } = await supabase
        .rpc('book_demo_slot', {
          p_slot_id:          new_slot_id,
          p_lead_id:          current.lead_id,
          p_expected_version: new_slot_version ?? 1,
        });

      if (lockErr) return sendError(res, 'Booking error. Please retry.', 500);
      if (!(lockResult as any)?.success) return sendError(res, (lockResult as any)?.message ?? 'New slot unavailable.', 409);

      const { data: newSlot } = await supabase
        .from('coach_available_slots')
        .select('slot_start, slot_end, coach_id')
        .eq('id', new_slot_id)
        .single();

      if (!newSlot) {
        await releaseSlot(new_slot_id, '[Reschedule] slot read failed');
        return sendError(res, 'Could not read new slot details.', 500);
      }

      const { data: newDemo, error: insertErr } = await supabase
        .from('demo_sessions')
        .insert({
          ...current,
          id:                  undefined,
          created_at:          undefined,
          updated_at:          undefined,
          slot_id:             new_slot_id,
          scheduled_at:        newSlot.slot_start,
          coach_id:            newSlot.coach_id,
          status:              'scheduled',
          demo_outcome:        null,
          outcome_notes:       null,
          outcome_recorded_at: null,
          reminder_24h_sent:   false,
          reminder_1h_sent:    false,
          reminder_15min_sent: false,
          meeting_link:        null,
          meeting_id:          null,
          rescheduled_from_id: current.id,
          created_by:          (req.user as any)?.id,
        })
        .select()
        .single();

      if (insertErr || !newDemo) {
        await releaseSlot(new_slot_id, '[Reschedule] insert failed');
        return sendError(res, 'Failed to create rescheduled demo.', 500);
      }

      // Mark old demo as rescheduled + release its slot
      await supabase
        .from('demo_sessions')
        .update({ status: 'rescheduled', demo_outcome: 'rescheduled', updated_at: new Date().toISOString() })
        .eq('id', current.id);

      if (current.slot_id) {
        await releaseSlot(current.slot_id as string, '[Reschedule] old slot');
      }

      // Generate meeting link for new demo in background
      generateMeetingLink(newDemo as any)
        .then(info => supabase.from('demo_sessions').update(info).eq('id', newDemo.id))
        .catch((e: Error) => console.error('[Reschedule] Meeting link error:', e.message));

      sendSuccess(res, {
        new_demo_id:  newDemo.id,
        scheduled_at: newDemo.scheduled_at,
        old_demo_id:  current.id,
      }, 'Demo rescheduled successfully');
    } catch (err: any) {
      sendError(res, err.message);
    }
  }
);

// -- POST /api/demo-sessions/:id/feedback --------------------------------
router.post(
  '/:id/feedback',
  requireAuth,
  requireRole('COACH'),
  async (req: AuthRequest, res: Response) => {
    try {
      const {
        coach_assessment_level, coach_recommended_batch_id,
        coach_recommended_curriculum_level, coach_notes,
        coach_conversion_confidence,
        parent_rating, would_enroll, parent_liked, parent_concerns,
      } = req.body;

      const { data: demo, error: fetchErr } = await supabase
        .from('demo_sessions')
        .select('id, lead_id, coach_id, academy_id')
        .eq('id', req.params.id)
        .eq('academy_id', req.academyId as string)
        .single();

      if (fetchErr || !demo) return sendError(res, 'Demo not found', 404);

      const { data, error } = await supabase
        .from('demo_feedback')
        .upsert(
          {
            academy_id:                        demo.academy_id,
            demo_id:                           demo.id,
            coach_id:                          demo.coach_id,
            lead_id:                           demo.lead_id,
            coach_assessment_level,
            coach_recommended_batch_id,
            coach_recommended_curriculum_level,
            coach_notes,
            coach_conversion_confidence,
            coach_submitted_at:                new Date().toISOString(),
            parent_rating,
            would_enroll,
            parent_liked,
            parent_concerns,
          },
          { onConflict: 'demo_id' }
        )
        .select()
        .single();

      if (error) throw error;

      // Update avg_demo_rating on coach profile (non-blocking)
      refreshCoachRating(demo.coach_id as string, demo.academy_id as string)
        .catch((e: Error) => console.error('[Feedback] Rating refresh error:', e.message));

      sendSuccess(res, data, 'Feedback submitted');
    } catch (err: any) {
      sendError(res, err.message);
    }
  }
);

// -- Helpers -------------------------------------------------------------

/**
 * Queue post-demo automation tasks.
 * The unique constraint on (demo_id, automation_type) in the DB is the
 * final safety net against duplicate rows if called more than once.
 */
async function queuePostDemoAutomations(
  demo:      { id: string; lead_id: string; parent_phone?: string; student_name?: string; student_current_level?: string },
  outcome:   string,
  academyId: string
): Promise<void> {
  const now = new Date();

  const tasksByOutcome: Record<string, Array<{ type: string; delayMin: number }>> = {
    enrolled: [
      { type: 'send_enrollment_cta',       delayMin: 0    },
      { type: 'create_student_profile',    delayMin: 5    },
      { type: 'send_batch_recommendation', delayMin: 30   },
      { type: 'send_payment_link',         delayMin: 60   },
    ],
    follow_up: [
      { type: 'send_follow_up_whatsapp',        delayMin: 60   },
      { type: 'send_curriculum_recommendation', delayMin: 1440 },
    ],
    not_interested: [],
    no_show:        [],
    rescheduled:    [],
  };

  const tasks = tasksByOutcome[outcome] ?? [];
  if (tasks.length === 0) return;

  const rows = tasks.map(task => ({
    academy_id:      academyId,
    demo_id:         demo.id,
    lead_id:         demo.lead_id,
    automation_type: task.type,
    payload: {
      student_name:  demo.student_name,
      parent_phone:  demo.parent_phone,
      student_level: demo.student_current_level,
    },
    status:        'pending',
    scheduled_for: new Date(now.getTime() + task.delayMin * 60_000).toISOString(),
  }));

  const { error } = await supabase.from('post_demo_automation_queue').insert(rows);
  if (error) console.error('[queuePostDemoAutomations] Insert error:', error.message);
}

/** Recompute avg_demo_rating from all submitted feedback for a coach. */
async function refreshCoachRating(coachId: string, academyId: string): Promise<void> {
  const { data: ratings } = await supabase
    .from('demo_feedback')
    .select('parent_rating')
    .eq('coach_id', coachId)
    .not('parent_rating', 'is', null);

  if (!ratings || ratings.length === 0) return;

  const avg = ratings.reduce(
    (sum: number, r: { parent_rating: number | null }) => sum + (r.parent_rating ?? 0),
    0
  ) / ratings.length;

  await supabase
    .from('users')
    .update({ avg_demo_rating: Math.round(avg * 100) / 100 })
    .eq('id', coachId)
    .eq('academy_id', academyId);
}

export default router;
