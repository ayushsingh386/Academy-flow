// ══════════════════════════════════════════════════════════════════════
// backend/src/routes/scheduling.ts
//
// PURPOSE: API routes for the coach scheduling intelligence system.
//   - Calendar view of available slots grouped by date
//   - Ranked coach recommendations for a requested slot
//   - Trigger on-demand slot regeneration for a coach
//   - Day-view: merge slots + booked demos for a coach's day schedule
//
// MIDDLEWARE: requireAuth (sets req.academyId + req.role + req.user)
// DOES NOT MODIFY: Any existing route files
// ══════════════════════════════════════════════════════════════════════

import { Router, Response } from 'express';
import { format, addDays } from 'date-fns';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import { sendSuccess, sendError } from '../utils/response';
import { findBestCoaches, getSlotCalendar } from '../services/coachAutoAssignmentService';
import { generateSlotsForCoach } from '../services/slotGenerationService';

const router = Router();

// ── GET /api/scheduling/calendar ──────────────────────────────────────
// Returns available slots grouped by date for the booking calendar UI.
// Query params: start (YYYY-MM-DD), end (YYYY-MM-DD)
router.get('/calendar', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const startDate = (req.query.start as string) || format(new Date(), 'yyyy-MM-dd');
    const endDate   = (req.query.end   as string) || format(addDays(new Date(), 14), 'yyyy-MM-dd');

    const calendar = await getSlotCalendar(req.academyId!, startDate, endDate);
    sendSuccess(res, calendar, 'Calendar retrieved');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

// ── GET /api/scheduling/recommend ─────────────────────────────────────
// Returns scored + ranked coaches for a specific time slot and student profile.
// Query params: slot_time (ISO), student_level, preferred_language
router.get('/recommend', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { slot_time, student_level, preferred_language } = req.query as Record<string, string>;

    if (!slot_time) {
      return sendError(res, 'slot_time is required (ISO datetime)', 400);
    }

    const result = await findBestCoaches(req.academyId!, slot_time, {
      student_level:      student_level      || 'beginner',
      preferred_language: preferred_language || 'English',
    });

    sendSuccess(res, result, `${result.total_available} coaches available`);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

// ── POST /api/scheduling/generate/:coachId ────────────────────────────
// Manually trigger slot generation for a specific coach.
// Useful after availability templates are updated.
// Admin/Owner only.
router.post(
  '/generate/:coachId',
  requireAuth,
  requireRole('ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const coachId   = req.params.coachId;
      const academyId = req.academyId as string;

      if (!academyId) return sendError(res, 'Academy not resolved', 403);

      // Fire non-blocking (respond immediately, generation happens in background)
      generateSlotsForCoach(String(coachId), academyId)
        .then(r => console.log(`[Scheduling] Manual regen for ${coachId}:`, r))
        .catch(e => console.error(`[Scheduling] Manual regen error:`, e.message));

      sendSuccess(res, { coach_id: coachId }, 'Slot generation started in background');
    } catch (err: any) {
      sendError(res, err.message);
    }
  }
);

// ── GET /api/scheduling/day-view/:coachId ─────────────────────────────
// Returns a merged view of available slots + booked demos for a specific date.
// Coaches can only see their own schedule. Admins can see any coach.
// Query param: date (YYYY-MM-DD, defaults to today)
router.get('/day-view/:coachId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { coachId } = req.params;
    const { academyId, role } = req;

    // Role enforcement: coaches can only view their own schedule
    if (role === 'Coach' && (req.user as any)?.id !== coachId) {
      return sendError(res, 'You can only view your own schedule', 403);
    }

    const date = (req.query.date as string) || format(new Date(), 'yyyy-MM-dd');

    const [{ data: slots, error: slotsErr }, { data: demos, error: demosErr }] =
      await Promise.all([
        req.supabase!
          .from('coach_available_slots')
          .select('id, slot_start, slot_end, slot_status, booked_by_lead_id, version')
          .eq('coach_id', coachId)
          .eq('academy_id', academyId)
          .eq('slot_date', date)
          .order('slot_start'),
        req.supabase!
          .from('demo_sessions')
          .select(
            'id, scheduled_at, duration_minutes, status, student_name, ' +
            'student_current_level, meeting_link, parent_name, parent_phone'
          )
          .eq('coach_id', coachId)
          .eq('academy_id', academyId)
          .gte('scheduled_at', `${date}T00:00:00Z`)
          .lte('scheduled_at', `${date}T23:59:59Z`)
          .neq('status', 'cancelled'),
      ]);

    if (slotsErr) throw slotsErr;
    if (demosErr) throw demosErr;

    sendSuccess(res, {
      date,
      coach_id: coachId,
      slots:    slots  || [],
      demos:    demos  || [],
    });
  } catch (err: any) {
    sendError(res, err.message);
  }
});

// ── GET /api/scheduling/slots ──────────────────────────────────────────
// Flat list of available slots with optional filters.
// Query: coach_id, date, expertise_level, language
router.get('/slots', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { coach_id, date, expertise_level, language } = req.query as Record<string, string>;
    const { academyId } = req;

    let query = req.supabase!
      .from('coach_available_slots')
      .select(`
        id, slot_date, slot_start, slot_end, version, coach_id,
        coach:users!inner(
          id, name, full_name, expertise_level, languages,
          avg_demo_rating, is_available_for_demos, timezone
        )
      `)
      .eq('academy_id', academyId)
      .eq('slot_status', 'available')
      .order('slot_start', { ascending: true });

    if (coach_id) query = query.eq('coach_id', coach_id);
    if (date)     query = query.eq('slot_date', date);

    const { data, error } = await query;
    if (error) throw error;

    // Post-filter by expertise and language (array fields can't be filtered in Supabase query)
    let filtered = (data || []) as any[];
    if (expertise_level) {
      filtered = filtered.filter(
        s => s.coach?.expertise_level === expertise_level ||
             s.coach?.expertise_level === 'all_levels'
      );
    }
    if (language) {
      filtered = filtered.filter(s => s.coach?.languages?.includes(language));
    }

    sendSuccess(res, filtered, `${filtered.length} slots found`);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

export default router;
