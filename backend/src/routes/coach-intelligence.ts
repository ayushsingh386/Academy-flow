import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';
import { supabase } from '../config/supabase';

const router = Router();

/**
 * GET /api/coach-intelligence/slots
 * Fetch available demo slots.
 * Query Params: coach_id, date, expertise_level, language
 */
router.get('/slots', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { coach_id, date, expertise_level, language } = req.query;
    const { academyId } = req;

    let query = req.supabase!
      .from('coach_available_slots')
      .select(`
        *,
        coach:coach_id (
          id,
          expertise_level,
          languages,
          timezone,
          role
        )
      `)
      .eq('academy_id', academyId)
      .eq('slot_status', 'available');

    if (coach_id) query = query.eq('coach_id', coach_id);
    if (date) query = query.eq('slot_date', date);
    
    const { data, error } = await query;
    if (error) throw error;

    // Filter by expertise and language if provided (post-query because of array/logic)
    let filtered = data || [];
    if (expertise_level) {
      filtered = filtered.filter((s: any) => s.coach.expertise_level === expertise_level || s.coach.expertise_level === 'all_levels');
    }
    if (language) {
      filtered = filtered.filter((s: any) => s.coach.languages?.includes(language));
    }

    sendSuccess(res, filtered, 'Available slots retrieved');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * POST /api/coach-intelligence/book
 * Book a demo slot atomically.
 * Body: { slot_id, lead_id, version }
 */
router.post('/book', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { slot_id, lead_id, version } = req.body;
    const { academyId } = req;

    if (!slot_id || !lead_id || version === undefined) {
      return sendError(res, 'Missing slot_id, lead_id, or version', 400);
    }

    // Call the RPC function for atomic booking
    const { data, error } = await req.supabase!.rpc('book_demo_slot', {
      p_slot_id: slot_id,
      p_lead_id: lead_id,
      p_expected_version: version
    });

    if (error) throw error;

    if (!data.success) {
      return sendError(res, data.message, 409); // Conflict
    }

    // Create the demo session record
    // First, get the slot details to populate the session
    const { data: slot } = await req.supabase!
      .from('coach_available_slots')
      .select('*')
      .eq('id', slot_id)
      .single();

    const { error: sessionError } = await req.supabase!
      .from('demo_sessions')
      .insert([{
        academy_id: academyId,
        lead_id: lead_id,
        coach_id: slot.coach_id,
        slot_id: slot_id,
        scheduled_at: slot.slot_start,
        status: 'scheduled'
      }]);

    if (sessionError) throw sessionError;

    sendSuccess(res, { slot_id }, 'Demo slot booked successfully');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * GET /api/coach-intelligence/profile/:id
 * Get coach intelligence profile
 */
router.get('/profile/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;

    const { data, error } = await req.supabase!
      .from('coaches')
      .select('id, name, email, phone, specialization, experience, is_frozen')
      .match({ id, academy_id: academyId })
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Coach not found', 404);

    // Merge guaranteed columns with intelligence defaults for missing columns
    const profile = {
      ...data,
      expertise_level: (data as any).expertise_level ?? 'intermediate',
      languages: (data as any).languages ?? ['English'],
      max_demos_per_day: (data as any).max_demos_per_day ?? 3,
      max_students: (data as any).max_students ?? 20,
      current_student_count: (data as any).current_student_count ?? 0,
      demo_conversion_rate: (data as any).demo_conversion_rate ?? 0,
      avg_demo_rating: (data as any).avg_demo_rating ?? 0,
      is_available_for_demos: (data as any).is_available_for_demos ?? true,
      timezone: (data as any).timezone ?? 'Asia/Kolkata',
    };

    sendSuccess(res, profile);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * GET /api/coach-intelligence/availability/:coachId
 * Read real schedule from existing coach_availability table.
 * Returns the weekly schedule used by the slot generator.
 */
router.get('/availability/:coachId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { coachId } = req.params;
    const { academyId } = req;

    const { data, error } = await req.supabase!
      .from('coach_availability')
      .select('*')
      .match({ coach_id: coachId, academy_id: academyId })
      .order('day_of_week')
      .order('start_time');

    if (error) throw error;
    sendSuccess(res, data || [], 'Schedule retrieved');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * GET /api/coach-intelligence/availability-templates/:coachId
 * Alias that reads from coach_availability (the real source of truth).
 * Kept for backward compat with CoachIntelligencePage.
 */
router.get('/availability-templates/:coachId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { coachId } = req.params;
    const { academyId } = req;

    const { data, error } = await req.supabase!
      .from('coach_availability')
      .select('id, day_of_week, start_time, end_time, is_available, is_class')
      .match({ coach_id: coachId, academy_id: academyId })
      .order('day_of_week')
      .order('start_time');

    if (error) throw error;
    
    // Map to the format expected by CoachIntelligencePage
    const mapped = (data || []).map((s: any) => ({
      id: s.id,
      day_of_week: s.day_of_week,
      slot_start: s.start_time,
      slot_end: s.end_time,
      is_available: s.is_available,
      is_class: s.is_class,
      slot_type: s.is_class ? 'class_only' : 'demo'
    }));

    sendSuccess(res, mapped);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * POST /api/coach-intelligence/availability-templates
 * Bulk upsert into the real coach_availability table.
 * Body: array of { day_of_week, slot_start, slot_end, slot_type, coach_id }
 */
router.post('/availability-templates', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const slots: any[] = Array.isArray(req.body) ? req.body : [req.body];

    if (slots.length === 0) {
      return sendError(res, 'No slots provided', 400);
    }

    const coachId = slots[0].coach_id;
    if (!coachId) return sendError(res, 'coach_id is required', 400);

    // Map from intelligence format → coach_availability format
    const mapped = slots.map((s: any) => ({
      academy_id:  academyId,
      coach_id:    coachId,
      day_of_week: s.day_of_week,
      start_time:  s.slot_start,
      end_time:    s.slot_end,
      is_available: s.is_available !== false,
      is_class:    s.slot_type === 'class_only'
    }));

    // Replace all slots for this coach
    const { error: delErr } = await req.supabase!
      .from('coach_availability')
      .delete()
      .match({ coach_id: coachId, academy_id: academyId });

    if (delErr) throw delErr;

    const { data, error: insErr } = await req.supabase!
      .from('coach_availability')
      .insert(mapped)
      .select();

    if (insErr) throw insErr;

    sendSuccess(res, data, 'Schedule updated');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

export default router;

