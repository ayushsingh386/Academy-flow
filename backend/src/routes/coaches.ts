import { Router, Response } from 'express';
import { supabase as supabaseAdmin } from '../config/supabase';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import bcrypt from 'bcryptjs';
import { sendSuccess, sendError } from '../utils/response';
import { z } from 'zod';
import { fromZodError } from 'zod-validation-error';

const router = Router();

const CoachSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Invalid email address'),
  phone: z.string().regex(/^\+?[\d\s\-()]{10,20}$/, 'Invalid phone format').optional().nullable(),
  experience_years: z.coerce.number().min(0).max(60).optional().nullable(),
  specialization: z.string().max(100).optional().nullable(),
  time_slot: z.string().max(100).optional().nullable(),
  availability_status: z.enum(['Available', 'Not Available', 'Class', 'Demo']).default('Available'),
  completed_sessions: z.coerce.number().default(0),
  available_start_time: z.string().optional().nullable(),
  available_end_time: z.string().optional().nullable(),
  username: z.string().min(3, 'Username must be at least 3 characters').max(30).regex(/^[a-zA-Z0-9._-]+$/, 'Username can only contain letters, numbers, dots, underscores, and hyphens'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  branch_id: z.string().uuid().optional().nullable(),
});

router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data: coaches, error } = await req.supabase!
      .from('coaches')
      .select('id, name, email, phone, specialization, experience_years, time_slot, username, academy_id, availability_status, is_frozen, calendly_link, created_at')
      .eq('academy_id', academyId)
      .eq('is_archived', false);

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

    const { data: allUpcomingDemos } = await req.supabase!
      .from('demos')
      .select('coach_id')
      .match({ status: 'SCHEDULED', academy_id: academyId });

    const enrichedCoaches = (coaches || []).map(coach => {
      // Respect manual status if set to something restrictive
      let currentStatus = coach.availability_status || 'Available';
      
      const slot = (availability || []).find(s => {
        const start = (s.start_time || '').slice(0, 5);
        const end = (s.end_time || '').slice(0, 5);
        return s.coach_id === coach.id && start <= currentTime && end > currentTime;
      });
      if (slot) {
        if (slot.is_class) currentStatus = 'Class';
        else if (slot.is_available && currentStatus === 'Not Available') currentStatus = 'Available';
      }
      
      const activeBatch = (batches || []).find(b => b.coach_id === coach.id && b.days?.includes(dayName) && (() => {
        const [start, end] = (b.time_slot || '').split('-');
        return start && end && currentTime >= start && currentTime < end;
      })());
      if (activeBatch) currentStatus = 'Class';
      
      // If any upcoming demo is scheduled, mark as Demo (Yellow)
      // This fulfills the request: "toggle it to yellow after the demo is schedule"
      if ((allUpcomingDemos || []).find(d => d.coach_id === coach.id)) {
        currentStatus = 'Demo';
      }
      
      return { ...coach, availability_status: currentStatus };
    });

    sendSuccess(res, enrichedCoaches);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

// GET all archived coaches
router.get('/archived', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data: coaches, error } = await req.supabase!
      .from('coaches')
      .select('id, name, email, phone, specialization, experience_years, time_slot, username, academy_id, availability_status, is_frozen, calendly_link, created_at')
      .eq('academy_id', academyId)
      .eq('is_archived', true);

    if (error) throw error;
    sendSuccess(res, coaches || []);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

router.post('/', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const val = CoachSchema.safeParse(req.body);
    if (!val.success) {
      const errorMessage = fromZodError(val.error).message;
      console.warn('[Coaches POST Validation Error]:', errorMessage, 'Body:', JSON.stringify(req.body));
      return sendError(res, errorMessage, 400);
    }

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
      .select('id, name, email, phone, specialization, experience_years, time_slot, username, academy_id')
      .single();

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

    // 4. Sync to staff table for unified login
    const password_hash = await bcrypt.hash(password, 10);
    await req.supabase!.from('staff').insert({
      academy_id: academyId,
      username: username.toLowerCase(),
      password_hash,
      full_name: name,
      role: 'Coach',
      email: email.toLowerCase(),
      phone,
      experience_years: experience_years || 0,
      specialization,
      is_active: true
    });

    sendSuccess(res, data, 'Coach created', 201);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

router.patch('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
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

    const { data, error } = await req.supabase!.from('coaches')
      .update(updates)
      .match({ id, academy_id: academyId })
      .select('id, name, email, phone, specialization, experience_years, time_slot, username, academy_id')
      .single();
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

router.put('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { password, available_start_time, available_end_time, ...updates } = req.body;
    
    // 1. Update coaches table
    const { data, error } = await req.supabase!.from('coaches')
      .update(updates)
      .match({ id, academy_id: academyId })
      .select('id, name, email, phone, specialization, experience_years, time_slot, username, academy_id, availability_status, is_frozen')
      .single();
    
    if (error) throw error;

    // 2. Update password in Supabase Auth if provided
    if (password) {
      const { data: users } = await supabaseAdmin.auth.admin.listUsers();
      const user = users.users.find(u => u.email === `${data.username}@coach.chesscrm.com`);
      if (user) {
        await supabaseAdmin.auth.admin.updateUserById(user.id, { password });
      }

      // Also update password_hash in staff table
      const password_hash = await bcrypt.hash(password, 10);
      await req.supabase!.from('staff').update({ password_hash }).match({ username: data.username, academy_id: academyId });
    }

    // Update other fields in staff table
    await req.supabase!.from('staff').update({
      full_name: data.name,
      email: data.email,
      phone: data.phone,
      experience_years: data.experience_years,
      specialization: data.specialization
    }).match({ username: data.username, academy_id: academyId });

    // 3. Update coach_availability if times provided
    if (available_start_time && available_end_time) {
      // Re-insert 7-day default availability
      await req.supabase!.from('coach_availability').delete().match({ coach_id: id, academy_id: academyId });
      const avails = Array.from({length: 7}).map((_, i) => ({
        academy_id: academyId,
        coach_id: id,
        day_of_week: i,
        start_time: available_start_time,
        end_time: available_end_time,
        is_available: true
      }));
      await req.supabase!.from('coach_availability').insert(avails);
    }

    sendSuccess(res, data);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

// ARCHIVE coach (Validated + RLS)
router.patch('/:id/archive', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    
    // 1. Mark as archived in coaches table
    const { data, error } = await req.supabase!
      .from('coaches')
      .update({ 
        is_archived: true, 
        archived_at: new Date().toISOString(),
      })
      .match({ id, academy_id: academyId })
      .select('username')
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Coach not found or access denied', 404);

    // 2. Disable in staff table
    await req.supabase!
      .from('staff')
      .update({ is_active: false })
      .match({ username: data.username, academy_id: academyId });

    sendSuccess(res, data, 'Coach archived successfully');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// RESTORE coach (Validated + RLS)
router.patch('/:id/restore', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    
    // 1. Mark as not archived in coaches table
    const { data, error } = await req.supabase!
      .from('coaches')
      .update({ 
        is_archived: false, 
        archived_at: null 
      })
      .match({ id, academy_id: academyId })
      .select('username')
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Coach not found or access denied', 404);

    // 2. Reactivate in staff table
    await req.supabase!
      .from('staff')
      .update({ is_active: true })
      .match({ username: data.username, academy_id: academyId });

    sendSuccess(res, data, 'Coach restored successfully');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

router.delete('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { data: coach } = await req.supabase!.from('coaches').select('username').match({ id, academy_id: academyId }).single();
    if (coach) {
      const { data: users } = await supabaseAdmin.auth.admin.listUsers();
      const user = users.users.find(u => u.email === `${coach.username}@coach.chesscrm.com`);
      if (user) await supabaseAdmin.auth.admin.deleteUser(user.id);
      
      // Also delete from staff table
      await req.supabase!.from('staff').delete().match({ username: coach.username, academy_id: academyId });
    }
    await req.supabase!.from('coaches').delete().match({ id, academy_id: academyId });
    sendSuccess(res, null, 'Deleted');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message);
  }
});

function checkCoachAvailabilityInMemory(
  availability: any[],
  batches: any[],
  demos: any[],
  absences: any[],
  checkDate: Date
): boolean {
  const demoDurationMins = 30;
  const demoEnd = new Date(checkDate.getTime() + demoDurationMins * 60000);
  const dayOfWeek = checkDate.getDay();
  const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dayOfWeek];
  const shortDayName = dayName.slice(0, 3);
  const dateOnly = checkDate.toISOString().split('T')[0];

  // Helper to convert Date to HH:mm
  const toTimeString5 = (date: Date) => {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  };
  const start5 = toTimeString5(checkDate);
  const end5 = toTimeString5(demoEnd);

  // 1. Absence
  const isAbsent = (absences || []).some(a => a.absence_date === dateOnly);
  if (isAbsent) return false;

  // 2. Grid availability
  const isAvailable = (availability || []).some(slot => {
    const slotStart = (slot.start_time || '').slice(0, 5);
    const slotEnd = (slot.end_time || '').slice(0, 5);
    return slot.day_of_week === dayOfWeek && slotStart <= start5 && slotEnd >= end5 && !slot.is_class && slot.is_available;
  });
  if (!isAvailable) return false;

  // 3. Batch conflict
  const hasBatch = (batches || []).some((b: any) => {
    const isDayMatch = b.days?.includes(dayName) || (typeof b.time_slot === 'string' && b.time_slot.includes(shortDayName));
    if (!isDayMatch) return false;

    const timeParts = (b.time_slot || '').split('-').map((t: string) => t.trim());
    const parseTime = (str: string) => {
      const match = str.toLowerCase().match(/(\d{1,2}):(\d{2})\s*(am|pm)?/);
      if (!match) return null;
      let h = parseInt(match[1], 10);
      const m = parseInt(match[2], 10);
      const ampm = match[3];
      if (ampm === 'pm' && h < 12) h += 12;
      if (ampm === 'am' && h === 12) h = 0;
      return h * 60 + m;
    };

    const batchStartMins = parseTime(timeParts[0]);
    if (batchStartMins === null) return false;

    const batchEndMins = timeParts[1] ? parseTime(timeParts[1]) : batchStartMins + 60;
    if (batchEndMins === null) return false;

    const demoStartMins = checkDate.getHours() * 60 + checkDate.getMinutes();
    const demoEndMins = demoStartMins + 30;

    return (demoStartMins < batchEndMins) && (demoEndMins > batchStartMins);
  });
  if (hasBatch) return false;

  // 4. Demo conflict
  const hasDemo = (demos || []).some(d => {
    const dDate = new Date(d.demo_time);
    const existingStart = dDate.getTime();
    const existingEnd = existingStart + 30 * 60000;
    const demoStart = checkDate.getTime();
    const demoEndVal = demoStart + 30 * 60000;
    return (existingStart < demoEndVal) && (existingEnd > demoStart);
  });
  if (hasDemo) return false;

  return true;
}

async function checkCoachAvailability(
  supabase: any,
  coachId: string,
  academyId: string,
  demoTime: string,
  role: string
): Promise<{ available: boolean; reason?: string }> {
  const d = new Date(demoTime);
  const dateOnly = d.toISOString().split('T')[0];
  const day = d.getDay();

  // 0. Global Status Check
  let coachQuery = supabase.from('coaches').select('availability_status, is_frozen').eq('id', coachId);
  if (role !== 'super_admin') {
    coachQuery = coachQuery.eq('academy_id', academyId);
  }
  const { data: coach } = await coachQuery.single();
  if (!coach || coach.is_frozen) {
    return { available: false, reason: 'Coach not found or is frozen.' };
  }
  if (coach.availability_status === 'Not Available' || coach.availability_status === 'Class') {
    return { 
      available: false, 
      reason: coach.availability_status === 'Class' 
        ? 'Coach already has a class scheduled at this time.' 
        : 'Coach is unavailable at this time.' 
    };
  }

  // 1. Fetch grid availability
  let gridQuery = supabase.from('coach_availability').select('*').match({ coach_id: coachId, day_of_week: day });
  if (role !== 'super_admin') {
    gridQuery = gridQuery.eq('academy_id', academyId);
  }

  // 2. Fetch batches
  let batchesQuery = supabase.from('batches').select('time_slot, days').match({ coach_id: coachId, is_active: true });
  if (role !== 'super_admin') {
    batchesQuery = batchesQuery.eq('academy_id', academyId);
  }

  // 3. Fetch scheduled demos within +/- 30 mins range
  const startRange = new Date(d.getTime() - 29 * 60000).toISOString();
  const endRange = new Date(d.getTime() + 29 * 60000).toISOString();
  let demosQuery = supabase.from('demos').select('demo_time').match({ coach_id: coachId, status: 'SCHEDULED' }).gte('demo_time', startRange).lte('demo_time', endRange);
  if (role !== 'super_admin') {
    demosQuery = demosQuery.eq('academy_id', academyId);
  }

  // 4. Fetch absences
  let absenceQuery = supabase.from('coach_absences').select('absence_date').match({ coach_id: coachId, absence_date: dateOnly });
  if (role !== 'super_admin') {
    absenceQuery = absenceQuery.eq('academy_id', academyId);
  }

  const [availRes, batchesRes, demosRes, absenceRes] = await Promise.all([
    gridQuery,
    batchesQuery,
    demosQuery,
    absenceQuery
  ]);

  const availability = availRes.data || [];
  const batches = batchesRes.data || [];
  const demos = demosRes.data || [];
  const absences = absenceRes.data || [];

  const isAvailable = checkCoachAvailabilityInMemory(availability, batches, demos, absences, d);
  if (!isAvailable) {
    // Determine specific reason
    const isAbsent = (absences || []).some((a: any) => a.absence_date === dateOnly);
    if (isAbsent) return { available: false, reason: 'Coach has reported absence for this date.' };

    const toTimeString5 = (date: Date) => {
      return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
    };
    const start5 = toTimeString5(d);
    const end5 = toTimeString5(new Date(d.getTime() + 30 * 60000));
    const isGridAvail = (availability || []).some((slot: any) => {
      const slotStart = (slot.start_time || '').slice(0, 5);
      const slotEnd = (slot.end_time || '').slice(0, 5);
      return slot.day_of_week === day && slotStart <= start5 && slotEnd >= end5 && !slot.is_class && slot.is_available;
    });
    if (!isGridAvail) return { available: false, reason: 'Coach is unavailable at this time according to their schedule.' };

    const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day];
    const shortDayName = dayName.slice(0, 3);
    const classConflict = (batches || []).some((b: any) => {
      const isDayMatch = b.days?.includes(dayName) || (typeof b.time_slot === 'string' && b.time_slot.includes(shortDayName));
      if (!isDayMatch) return false;

      const timeParts = (b.time_slot || '').split('-').map((t: string) => t.trim());
      const parseTime = (str: string) => {
        const match = str.toLowerCase().match(/(\d{1,2}):(\d{2})\s*(am|pm)?/);
        if (!match) return null;
        let h = parseInt(match[1], 10);
        const m = parseInt(match[2], 10);
        const ampm = match[3];
        if (ampm === 'pm' && h < 12) h += 12;
        if (ampm === 'am' && h === 12) h = 0;
        return h * 60 + m;
      };

      const batchStartMins = parseTime(timeParts[0]);
      if (batchStartMins === null) return false;

      const batchEndMins = timeParts[1] ? parseTime(timeParts[1]) : batchStartMins + 60;
      if (batchEndMins === null) return false;

      const demoStartMins = d.getHours() * 60 + d.getMinutes();
      const demoEndMins = demoStartMins + 30;

      return (demoStartMins < batchEndMins) && (demoEndMins > batchStartMins);
    });
    if (classConflict) return { available: false, reason: 'Coach already has a class scheduled at this time.' };

    return { available: false, reason: 'Coach already has another demo scheduled at this time.' };
  }

  return { available: true };
}

router.get('/:id/availability-check', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { time } = req.query;
    const { academyId, role } = req;
    if (!time) return sendError(res, 'Time required', 400);

    const timeStr = typeof time === 'string' ? time : (Array.isArray(time) ? String(time[0]) : String(time));
    const academyIdStr = typeof academyId === 'string' ? academyId : '';
    const roleStr = typeof role === 'string' ? role : 'coach';

    const result = await checkCoachAvailability(req.supabase!, id as string, academyIdStr as string, timeStr as string, roleStr as string);
    sendSuccess(res, result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message);
  }
});

router.get('/available-at-time', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { time } = req.query;
    const { academyId } = req;
    if (!time) return sendError(res, 'Time required', 400);

    const timeStr = typeof time === 'string' ? time : (Array.isArray(time) ? String(time[0]) : String(time));
    const d = new Date(timeStr);
    const day = d.getDay();
    const dateOnly = d.toISOString().split('T')[0];

    // 1. Fetch all active coaches for the academy
    const { data: coaches } = await req.supabase!
      .from('coaches')
      .select('id, name, email, availability_status')
      .eq('academy_id', academyId)
      .eq('is_frozen', false)
      .neq('availability_status', 'Not Available');

    if (!coaches || coaches.length === 0) {
      return sendSuccess(res, []);
    }

    const coachIds = coaches.map(c => c.id);

    // 2. Fetch all grids, batches, demos, and absences for these coaches
    const [availRes, batchesRes, demosRes, absenceRes] = await Promise.all([
      req.supabase!.from('coach_availability').select('*').eq('academy_id', academyId).in('coach_id', coachIds),
      req.supabase!.from('batches').select('coach_id, time_slot, days').eq('academy_id', academyId).in('coach_id', coachIds).eq('is_active', true),
      req.supabase!.from('demos').select('coach_id, demo_time').eq('academy_id', academyId).in('coach_id', coachIds).eq('status', 'SCHEDULED').gte('demo_time', new Date(d.getTime() - 29 * 60000).toISOString()).lte('demo_time', new Date(d.getTime() + 29 * 60000).toISOString()),
      req.supabase!.from('coach_absences').select('coach_id, absence_date').eq('academy_id', academyId).in('coach_id', coachIds).eq('absence_date', dateOnly)
    ]);

    const availability = availRes.data || [];
    const batches = batchesRes.data || [];
    const demos = demosRes.data || [];
    const absences = absenceRes.data || [];

    const availableCoaches = coaches.filter(coach => {
      const coachAvail = availability.filter(s => s.coach_id === coach.id);
      const coachBatches = batches.filter(b => b.coach_id === coach.id);
      const coachDemos = demos.filter(dm => dm.coach_id === coach.id);
      const coachAbsences = absences.filter(a => a.coach_id === coach.id);

      return checkCoachAvailabilityInMemory(coachAvail, coachBatches, coachDemos, coachAbsences, d);
    });

    sendSuccess(res, availableCoaches);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// Move GET /:id/stats before the generic /:id to ensure it matches first
router.get('/:id/stats', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId, role } = req;
    
    let queryBatches = req.supabase!.from('batches').select('*').eq('coach_id', id);
    let queryStudents = req.supabase!.from('students').select('*').eq('coach_id', id);
    let queryDemos = req.supabase!.from('demos').select('status').eq('coach_id', id);

    if (role !== 'super_admin') {
      queryBatches = queryBatches.eq('academy_id', academyId);
      queryStudents = queryStudents.eq('academy_id', academyId);
      queryDemos = queryDemos.eq('academy_id', academyId);
    }

    const [batchesRes, studentsRes, demosRes] = await Promise.all([
      queryBatches,
      queryStudents,
      queryDemos
    ]);

    if (batchesRes.error) throw batchesRes.error;
    if (studentsRes.error) throw studentsRes.error;
    if (demosRes.error) throw demosRes.error;

    sendSuccess(res, {
      batches: batchesRes.data || [],
      students: studentsRes.data || [],
      demos_completed: (demosRes.data || []).filter(d => d.status === 'COMPLETED').length
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message);
  }
});

router.get('/:id/suggestions', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId, role } = req;
    
    let coachQuery = req.supabase!.from('coaches').select('availability_status, is_frozen').eq('id', id);
    if (role !== 'super_admin') {
      coachQuery = coachQuery.eq('academy_id', academyId);
    }
    const { data: coach } = await coachQuery.single();

    if (!coach || coach.is_frozen || coach.availability_status === 'Not Available') {
      return sendSuccess(res, []);
    }

    // Fetch base data
    let availQuery = req.supabase!.from('coach_availability').select('*').match({ coach_id: id, is_available: true, is_class: false });
    let batchesQuery = req.supabase!.from('batches').select('time_slot, days').match({ coach_id: id, is_active: true });
    let demosQuery = req.supabase!.from('demos').select('demo_time').match({ coach_id: id, status: 'SCHEDULED' });
    let absenceQuery = req.supabase!.from('coach_absences').select('absence_date').eq('coach_id', id);

    if (role !== 'super_admin') {
      availQuery = availQuery.eq('academy_id', academyId);
      batchesQuery = batchesQuery.eq('academy_id', academyId);
      demosQuery = demosQuery.eq('academy_id', academyId);
      absenceQuery = absenceQuery.eq('academy_id', academyId);
    }

    const [availRes, batchesRes, demosRes, absenceRes] = await Promise.all([
      availQuery,
      batchesQuery,
      demosQuery,
      absenceQuery
    ]);

    const availability = availRes.data || [];
    const batches = batchesRes.data || [];
    const demos = demosRes.data || [];
    const absences = absenceRes.data || [];

    const suggestions: string[] = [];
    let baseTime = new Date();
    // Round to the next clean hour or half hour
    if (baseTime.getMinutes() < 30) {
      baseTime.setMinutes(30, 0, 0);
    } else {
      baseTime.setHours(baseTime.getHours() + 1);
      baseTime.setMinutes(0, 0, 0);
    }

    // Look ahead 7 days with 30-minute intervals (336 slots)
    for (let i = 0; i < 336 && suggestions.length < 5; i++) {
      const checkDate = new Date(baseTime.getTime() + i * 30 * 60000);
      
      const isAvailable = checkCoachAvailabilityInMemory(availability, batches, demos, absences, checkDate);
      if (!isAvailable) continue;

      suggestions.push(checkDate.toISOString());
    }

    sendSuccess(res, suggestions);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message);
  }
});


router.get('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId, role } = req;
    
    // 1. Try to find by Coach ID directly
    let query = req.supabase!.from('coaches')
      .select('id, name, email, phone, specialization, experience_years, time_slot, username, academy_id, availability_status, is_frozen, calendly_link, created_at')
      .eq('id', id);
    
    if (role !== 'super_admin') {
      query = query.eq('academy_id', academyId);
    }
    
    const { data: coachData, error: coachError } = await query.maybeSingle();
    
    if (coachError) throw coachError;
    
    if (coachData) {
      return sendSuccess(res, coachData);
    }

    // 2. If not found, check if 'id' is actually a Staff ID
    // Look up staff to get username
    const { data: staffData } = await req.supabase!
      .from('staff')
      .select('username')
      .eq('id', id)
      .maybeSingle();

    if (staffData) {
      const { data: coachByUsername, error: usernameError } = await req.supabase!
        .from('coaches')
        .select('id, name, email, phone, specialization, experience_years, time_slot, username, academy_id, availability_status, is_frozen, calendly_link, created_at')
        .match({ username: staffData.username, academy_id: academyId })
        .maybeSingle();
      
      if (usernameError) throw usernameError;
      if (coachByUsername) {
        return sendSuccess(res, coachByUsername);
      }
    }

    return sendError(res, 'Coach not found', 404);
  } catch (err: any) {
    console.error('[Coach GET by ID]', err);
    sendError(res, err.message);
  }
});

export default router;




