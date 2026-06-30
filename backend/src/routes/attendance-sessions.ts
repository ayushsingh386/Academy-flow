import { Router, Request, Response } from 'express';
import { supabase as supabaseAdmin } from '../config/supabase';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';
import { generateSessionsForMonth } from '../services/sessionGenerationService';

const router = Router();

// Generate a 6-digit PIN
function generatePin(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// ─── GET active sessions for a batch ──────────────────────────────────────
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { batch_id, active_only } = req.query;

    let query = req.supabase!
      .from('attendance_sessions')
      .select(`
        *,
        batches(name),
        coaches(name)
      `)
      .eq('academy_id', academyId)
      .order('started_at', { ascending: false })
      .limit(50);

    if (batch_id) query = query.eq('batch_id', batch_id as string);
    if (active_only === 'true') query = query.eq('is_active', true);

    const { data, error } = await query;
    if (error) throw error;
    sendSuccess(res, data, 'Sessions retrieved');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to fetch sessions', 500);
  }
});

// ─── POST bulk create attendance sessions (recurrence scheduling) ─────────
router.post('/bulk', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { sessions } = req.body as {
      sessions: Array<{
        batch_id: string;
        coach_id?: string | null;
        topic?: string;
        session_pin: string;
        is_active: boolean;
        status: string;
        started_at: string;
        expires_at: string;
      }>;
    };

    if (!sessions || !Array.isArray(sessions) || sessions.length === 0) {
      return sendError(res, 'Sessions array is required', 400);
    }

    // Map sessions to include academy_id
    const sessionsToInsert = sessions.map(s => ({
      batch_id: s.batch_id,
      coach_id: s.coach_id || null,
      topic: s.topic?.trim().slice(0, 200) || null,
      session_pin: s.session_pin,
      is_active: s.is_active ?? false,
      status: s.status || 'PENDING',
      started_at: s.started_at,
      expires_at: s.expires_at,
      academy_id: academyId,
    }));

    const { data, error } = await req.supabase!
      .from('attendance_sessions')
      .insert(sessionsToInsert)
      .select();

    if (error) throw error;
    sendSuccess(res, data, `Successfully scheduled ${sessions.length} sessions`);
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to schedule sessions', 500);
  }
});

// ─── POST create a new attendance session with PIN ─────────────────────────
router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { batch_id, coach_id, topic, expires_minutes } = req.body as {
      batch_id: string;
      coach_id?: string;
      topic?: string;
      expires_minutes?: number;
    };

    if (!batch_id) return sendError(res, 'batch_id is required', 400);

    // Verify batch belongs to this academy
    const { data: batch } = await req.supabase!
      .from('batches')
      .select('id, name')
      .match({ id: batch_id, academy_id: academyId })
      .single();

    if (!batch) return sendError(res, 'Batch not found or access denied', 404);

    // Expire any existing active sessions for this batch
    await req.supabase!
      .from('attendance_sessions')
      .update({ is_active: false })
      .match({ batch_id, academy_id: academyId, is_active: true });

    const pin = generatePin();
    const expiresMins = Math.min(expires_minutes || 120, 480); // max 8hr
    const expiresAt = new Date(Date.now() + expiresMins * 60 * 1000).toISOString();

    const { data, error } = await req.supabase!
      .from('attendance_sessions')
      .insert([{
        academy_id: academyId,
        batch_id,
        coach_id: coach_id || null,
        topic: topic?.trim().slice(0, 200) || null,
        session_pin: pin,
        is_active: true,
        started_at: new Date().toISOString(),
        expires_at: expiresAt,
      }])
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, `Session started with PIN: ${pin}`);
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to start session', 500);
  }
});

// ─── PATCH end/close a session ─────────────────────────────────────────────
router.patch('/:id/end', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const id = req.params.id as string;

    const { data, error } = await req.supabase!
      .from('attendance_sessions')
      .update({ is_active: false, ended_at: new Date().toISOString() })
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Session ended');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to end session', 500);
  }
});

// ─── PATCH update a session details / status ────────────────────────────────
router.patch('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const id = req.params.id as string;
    const { status, coach_id, topic, is_active } = req.body as {
      status?: string;
      coach_id?: string | null;
      topic?: string | null;
      is_active?: boolean;
    };

    const updateData: any = {};
    if (status !== undefined) updateData.status = status;
    if (coach_id !== undefined) updateData.coach_id = coach_id;
    if (topic !== undefined) updateData.topic = topic;
    if (is_active !== undefined) updateData.is_active = is_active;

    const { data, error } = await req.supabase!
      .from('attendance_sessions')
      .update(updateData)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Session updated');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to update session', 500);
  }
});


// ─── GET session check-ins (who attended) ─────────────────────────────────
router.get('/:id/checkins', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const id = req.params.id as string;

    const { data, error } = await req.supabase!
      .from('session_checkins')
      .select('*, students(name, phone)')
      .match({ session_id: id, academy_id: academyId })
      .order('checked_in_at', { ascending: true });

    if (error) throw error;
    sendSuccess(res, data, 'Check-ins retrieved');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to fetch check-ins', 500);
  }
});

// ─── POST manual check-in by coach (mark student present) ─────────────────
router.post('/:id/checkins', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const sessionId = req.params.id as string;
    const { student_id } = req.body as { student_id: string };

    if (!student_id) return sendError(res, 'student_id is required', 400);

    // Verify session is active
    const { data: session } = await req.supabase!
      .from('attendance_sessions')
      .select('id, batch_id, is_active')
      .match({ id: sessionId, academy_id: academyId })
      .single();

    if (!session) return sendError(res, 'Session not found', 404);
    if (!session.is_active) return sendError(res, 'Session is no longer active', 400);

    const { data, error } = await req.supabase!
      .from('session_checkins')
      .upsert([{
        session_id: sessionId,
        student_id,
        academy_id: academyId,
        checked_in_at: new Date().toISOString(),
        method: 'manual',
      }], { onConflict: 'session_id,student_id' })
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Student checked in');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to check in student', 500);
  }
});

// ─── PUBLIC: Student self check-in via PIN ─────────────────────────────────
// Does NOT require auth — used by the public check-in page
router.post('/pin-checkin', async (req: Request, res: Response) => {
  try {
    const { pin, student_name, phone } = req.body as {
      pin: string;
      student_name?: string;
      phone?: string;
    };

    if (!pin || !/^\d{6}$/.test(pin)) {
      return sendError(res, 'Invalid PIN format (must be 6 digits)', 400);
    }

    // Find active session with matching PIN
    const { data: session } = await supabaseAdmin
      .from('attendance_sessions')
      .select('id, batch_id, academy_id, is_active, expires_at, batches(name)')
      .eq('session_pin', pin)
      .eq('is_active', true)
      .gte('expires_at', new Date().toISOString())
      .single();

    if (!session) {
      return sendError(res, 'Invalid or expired PIN. Ask your coach for the current code.', 404);
    }

    // Try to look up student by phone
    let studentId: string | null = null;
    if (phone) {
      const cleaned = phone.replace(/[\s\-+()]/g, '');
      const { data: student } = await supabaseAdmin
        .from('students')
        .select('id')
        .eq('academy_id', session.academy_id)
        .or(`phone.eq.${cleaned},phone.eq.+${cleaned},phone.eq.91${cleaned}`)
        .single();
      if (student) studentId = student.id;
    }

    // Record the check-in (anonymous or linked to student)
    const { data, error } = await supabaseAdmin
      .from('session_checkins')
      .upsert([{
        session_id: session.id,
        student_id: studentId,
        academy_id: session.academy_id,
        checked_in_at: new Date().toISOString(),
        method: 'pin',
        display_name: student_name?.trim().slice(0, 100) || null,
        phone_provided: phone || null,
      }], { onConflict: studentId ? 'session_id,student_id' : undefined })
      .select()
      .single();

    if (error) throw error;

    sendSuccess(res, {
      batchName: (session.batches as unknown as { name: string } | null)?.name || 'Class',
      checkedInAt: data.checked_in_at,
    }, 'Check-in successful! Your attendance has been recorded.');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Check-in failed', 500);
  }
});

// ─── POST manually generate monthly sessions for active batches ───────────
router.post('/generate-monthly', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    
    if (req.role !== 'Owner' && req.role !== 'Admin') {
      return sendError(res, 'Unauthorized to trigger manual session generation', 403);
    }

    let { month } = req.body as { month?: string };

    if (!month) {
      // Default to next month
      const now = new Date();
      const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      month = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`;
    }

    if (!/^\d{4}-\d{2}$/.test(month)) {
      return sendError(res, 'Invalid month format (must be YYYY-MM)', 400);
    }

    const stats = await generateSessionsForMonth(month, academyId);
    sendSuccess(res, stats, `Successfully generated ${stats.sessionsCreated} sessions for ${month}`);
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to generate sessions', 500);
  }
});

export default router;

