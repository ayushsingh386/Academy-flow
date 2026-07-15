import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';

import { requireRole } from '../middleware/require-role';

const router = Router();

async function getCoachId(supabaseClient: any, id: string, academyId: string): Promise<string> {
  // 1. Try to find if this id exists in coaches table
  const { data: coach } = await supabaseClient
    .from('coaches')
    .select('id')
    .match({ id, academy_id: academyId })
    .maybeSingle();

  if (coach) return coach.id;

  // 2. If not found in coaches, check if it's a staff member's ID
  const { data: staff } = await supabaseClient
    .from('staff')
    .select('username')
    .match({ id, academy_id: academyId })
    .maybeSingle();

  if (staff) {
    // Find the coach with the same username
    const { data: coachByUsername } = await supabaseClient
      .from('coaches')
      .select('id')
      .match({ username: staff.username, academy_id: academyId })
      .maybeSingle();
    
    if (coachByUsername) return coachByUsername.id;
  }

  // 3. Fallback to the original id
  return id;
}

/**
 * GET /api/coach-availability/:coachId
 * Returns the weekly availability schedule for a specific coach
 */
router.get('/:coachId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { coachId: rawCoachId } = req.params;
    const { academyId } = req;

    const coachId = await getCoachId(req.supabase!, rawCoachId as string, (academyId as string) || '');

    const { data, error } = await req.supabase!
      .from('coach_availability')
      .select('*')
      .match({ coach_id: coachId, academy_id: academyId })
      .order('day_of_week')
      .order('start_time');

    if (error) throw error;
    sendSuccess(res, data || [], 'Availability retrieved');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

/**
 * PUT /api/coach-availability/:coachId
 * Bulk upsert: replaces ALL availability slots for a coach
 * Body: { slots: [{ day_of_week, start_time, end_time, is_available }] }
 */
router.put('/:coachId', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { coachId: rawCoachId } = req.params;
    const { slots } = req.body;
    const { academyId } = req;

    const coachId = await getCoachId(req.supabase!, rawCoachId as string, (academyId as string) || '');

    if (!Array.isArray(slots)) {
      return sendError(res, 'slots must be an array', 400);
    }

    // Delete existing slots for this coach
    const { error: deleteError } = await req.supabase!
      .from('coach_availability')
      .delete()
      .match({ coach_id: coachId, academy_id: academyId });

    if (deleteError) throw deleteError;

    // Insert new slots (if any)
    if (slots.length > 0) {
      const mapped = slots.map((s: any) => ({
        coach_id: coachId,
        academy_id: academyId,
        day_of_week: s.day_of_week,
        start_time: s.start_time,
        end_time: s.end_time,
        is_available: s.is_available !== false,
        is_class: !!s.is_class
      }));

      const { error: insertError } = await req.supabase!
        .from('coach_availability')
        .insert(mapped);

      if (insertError) throw insertError;
    }

    // Return the updated schedule
    const { data } = await req.supabase!
      .from('coach_availability')
      .select('*')
      .match({ coach_id: coachId, academy_id: academyId })
      .order('day_of_week')
      .order('start_time');

    sendSuccess(res, data || [], 'Availability updated');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

/**
 * GET /api/coach-availability/available?day=1&time=17:00
 * Finds coaches available at a given day of week and time
 */
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { day, time } = req.query;
    const { academyId } = req;

    if (day === undefined || !time) {
      return sendError(res, 'day and time query params are required', 400);
    }

    const dayNum = parseInt(day as string, 10);
    if (isNaN(dayNum) || dayNum < 0 || dayNum > 6) {
      return sendError(res, 'day must be 0-6 (0=Sun)', 400);
    }

    const { data, error } = await req.supabase!
      .from('coach_availability')
      .select('coach_id, start_time, end_time, coaches(id, name, email, phone, experience_years)')
      .eq('academy_id', academyId)
      .eq('day_of_week', dayNum)
      .eq('is_available', true)
      .lte('start_time', time as string)
      .gte('end_time', time as string);

    if (error) throw error;
    sendSuccess(res, data || [], 'Available coaches retrieved');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;

