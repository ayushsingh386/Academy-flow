import { Router, Response } from 'express';
import { supabase as supabaseAdmin } from '../config/supabase';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';
import { z } from 'zod';

const router = Router();

const CoachSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().regex(/^\+?[\d\s-]{10,15}$/, 'Invalid phone format'),
  experience_years: z.number().min(0).max(60).optional(),
  specialization: z.string().max(100).optional(),
  time_slot: z.string().max(100).optional(),
  availability_status: z.enum(['Available', 'Not Available', 'Class', 'Demo']).default('Available'),
  completed_sessions: z.number().default(0),
  available_start_time: z.string().optional(),
  available_end_time: z.string().optional(),
  username: z.string().min(3).max(30),
  password: z.string().min(6),
});

router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data: coaches, error } = await req.supabase!
      .from('coaches')
      .select('*')
      .eq('academy_id', academyId);

    if (error) throw error;

    const now = new Date();
    const dayOfWeek = now.getDay();
    const currentTime = now.toTimeString().slice(0, 5);

    const { data: availability } = await req.supabase!
      .from('coach_availability')
      .select('*')
      .match({ day_of_week: dayOfWeek, academy_id: academyId });

    const { data: batches } = await req.supabase!
      .from('batches')
      .select('coach_id, time_slot, days')
      .match({ is_active: true, academy_id: academyId });

    const startTimeStr = new Date(now.getTime() - 30 * 60000).toISOString();
    const endTimeStr = new Date(now.getTime() + 30 * 60000).toISOString();
    const { data: demos } = await req.supabase!
      .from('demos')
      .select('coach_id')
      .match({ status: 'SCHEDULED', academy_id: academyId })
      .gte('demo_time', startTimeStr)
      .lte('demo_time', endTimeStr);

    const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dayOfWeek];

    const enrichedCoaches = (coaches || []).map(coach => {
      let currentStatus = 'Not Available';
      const slot = (availability || []).find(s => s.coach_id === coach.id && s.start_time <= currentTime && s.end_time > currentTime);
      if (slot) {
        if (slot.is_class) currentStatus = 'Class';
        else if (slot.is_available) currentStatus = 'Available';
      }
      const activeBatch = (batches || []).find(b => b.coach_id === coach.id && b.days?.includes(dayName) && (() => {
        const [start, end] = (b.time_slot || '').split('-');
        return start && end && currentTime >= start && currentTime < end;
      })());
      if (activeBatch) currentStatus = 'Class';
      if ((demos || []).find(d => d.coach_id === coach.id)) currentStatus = 'Demo';
      return { ...coach, availability_status: currentStatus };
    });

    sendSuccess(res, enrichedCoaches);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const val = CoachSchema.safeParse(req.body);
    if (!val.success) return sendError(res, val.error.issues[0].message, 400);

    const { name, email, phone, experience_years, specialization, time_slot, available_start_time, available_end_time, password, username } = val.data;
    const { academyId } = req;
    const authEmail = `${username.toLowerCase()}@coach.chesscrm.com`;

    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: authEmail,
      password,
      email_confirm: true,
      user_metadata: { role: 'Coach', academy_id: academyId },
      app_metadata: { role: 'Coach', academy_id: academyId }
    });
    if (authError) throw authError;

    const { data, error } = await req.supabase!
      .from('coaches')
      .insert([{ name, email, phone, experience_years, specialization, time_slot, username, academy_id: academyId }])
      .select().single();

    if (error) {
      await supabaseAdmin.auth.admin.deleteUser(authUser.user.id);
      throw error;
    }

    if (available_start_time && available_end_time) {
      const avails = Array.from({length: 7}).map((_, i) => ({
        academy_id: academyId, coach_id: data.id, day_of_week: i, start_time: available_start_time, end_time: available_end_time, is_available: true
      }));
      await req.supabase!.from('coach_availability').insert(avails);
    }
    sendSuccess(res, data, 'Coach created', 201);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

router.put('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { password, available_start_time, available_end_time, ...updates } = req.body;

    if (password) {
      const { data: coach } = await req.supabase!.from('coaches').select('username').match({ id, academy_id: academyId }).single();
      if (coach) {
        const { data: users } = await supabaseAdmin.auth.admin.listUsers();
        const user = users.users.find(u => u.email === `${coach.username}@coach.chesscrm.com`);
        if (user) await supabaseAdmin.auth.admin.updateUserById(user.id, { password });
      }
    }

    const { data, error } = await req.supabase!.from('coaches').update(updates).match({ id, academy_id: academyId }).select().single();
    if (error) throw error;

    if (available_start_time && available_end_time) {
      await req.supabase!.from('coach_availability').delete().match({ coach_id: id, academy_id: academyId });
      const avails = Array.from({length: 7}).map((_, i) => ({
        academy_id: academyId, coach_id: id, day_of_week: i, start_time: available_start_time, end_time: available_end_time, is_available: true
      }));
      await req.supabase!.from('coach_availability').insert(avails);
    }
    sendSuccess(res, data);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { data: coach } = await req.supabase!.from('coaches').select('username').match({ id, academy_id: academyId }).single();
    if (coach) {
      const { data: users } = await supabaseAdmin.auth.admin.listUsers();
      const user = users.users.find(u => u.email === `${coach.username}@coach.chesscrm.com`);
      if (user) await supabaseAdmin.auth.admin.deleteUser(user.id);
    }
    await req.supabase!.from('coaches').delete().match({ id, academy_id: academyId });
    sendSuccess(res, null, 'Deleted');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

router.get('/:id/availability-check', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { time } = req.query;
    const { academyId } = req;
    if (!time) return sendError(res, 'Time required', 400);

    const d = new Date(time as string);
    const day = d.getDay();
    const tStr = d.toTimeString().slice(0, 5);

    const { data: coach } = await req.supabase!.from('coaches').select('availability_status, name').match({ id, academy_id: academyId }).single();
    if (!coach) return sendError(res, 'Coach not found', 404);

    const { data: slot } = await req.supabase!.from('coach_availability')
      .select('*').match({ coach_id: id, day_of_week: day, is_available: true, academy_id: academyId })
      .lte('start_time', tStr).gt('end_time', tStr).maybeSingle();

    if (!slot) return sendSuccess(res, { available: false, reason: 'Not marked as available' });

    const start = new Date(d.getTime() - 55 * 60000).toISOString();
    const end = new Date(d.getTime() + 55 * 60000).toISOString();
    const { data: demos } = await req.supabase!.from('demos').select('id').match({ coach_id: id, status: 'SCHEDULED', academy_id: academyId }).gte('demo_time', start).lte('demo_time', end);
    if (demos?.length) return sendSuccess(res, { available: false, reason: 'Busy with demo' });

    sendSuccess(res, { available: true });
  } catch (err: any) {
    sendError(res, err.message);
  }
});

router.get('/:id/stats', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { data: batches } = await req.supabase!.from('batches').select('*').match({ coach_id: id, academy_id: academyId });
    const { data: students } = await req.supabase!.from('students').select('*').match({ coach_id: id, academy_id: academyId });
    const { data: demos } = await req.supabase!.from('demos').select('status').match({ coach_id: id, academy_id: academyId });
    sendSuccess(res, { batches, students, demos_completed: demos?.filter(d => d.status === 'COMPLETED').length });
  } catch (err: any) {
    sendError(res, err.message);
  }
});

export default router;




