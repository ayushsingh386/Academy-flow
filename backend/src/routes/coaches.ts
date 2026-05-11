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
});

router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data: coaches, error } = await req.supabase!
      .from('coaches')
      .select('id, name, email, phone, specialization, experience_years, time_slot, username, academy_id, availability_status, is_frozen, created_at')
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

    const { data: allUpcomingDemos } = await req.supabase!
      .from('demos')
      .select('coach_id')
      .match({ status: 'SCHEDULED', academy_id: academyId });

    const enrichedCoaches = (coaches || []).map(coach => {
      // Respect manual status if set to something restrictive
      let currentStatus = coach.availability_status || 'Available';
      
      const slot = (availability || []).find(s => s.coach_id === coach.id && s.start_time <= currentTime && s.end_time > currentTime);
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

router.get('/:id/availability-check', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { time } = req.query;
    const { academyId, role } = req;
    if (!time) return sendError(res, 'Time required', 400);

    const d = new Date(time as string);
    const day = d.getDay();
    const tStr = d.toTimeString().slice(0, 5); // HH:mm
    const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day];

    let coachQuery = req.supabase!.from('coaches').select('availability_status, name').eq('id', id);
    if (role !== 'super_admin') {
      coachQuery = coachQuery.eq('academy_id', academyId);
    }
    const { data: coach } = await coachQuery.single();
    if (!coach) return sendError(res, 'Coach not found', 404);

    // 1. Check Explicitly Marked Status (Global)
    if (coach.availability_status === 'Not Available' || coach.availability_status === 'Class') {
      const statusMsg = coach.availability_status === 'Class' ? 'a class' : 'unavailable';
      return sendSuccess(res, { 
        available: false, 
        reason: coach.availability_status === 'Class' 
          ? 'Coach already has a class scheduled at this time.' 
          : 'Coach is unavailable at this time.' 
      });
    }

    // 2. Check Manual Availability Grid (Source of Truth for "Green")
    let gridQuery = req.supabase!.from('coach_availability')
      .select('*').match({ coach_id: id, day_of_week: day })
      .lte('start_time', tStr).gt('end_time', tStr);
    
    if (role !== 'super_admin') {
      gridQuery = gridQuery.eq('academy_id', academyId);
    }
    const { data: slot } = await gridQuery.maybeSingle();

    if (slot && slot.is_class) {
      return sendSuccess(res, { available: false, reason: 'Coach already has a class scheduled at this time.' });
    }
    
    // STRICT: If no available slot found in grid, block it.
    if (!slot || !slot.is_available) {
      return sendSuccess(res, { available: false, reason: 'Coach is unavailable at this time.' });
    }

    // 3. Check for Batch/Class Conflicts (±30 mins overlap)
    let batchesQuery = req.supabase!
      .from('batches')
      .select('time_slot, days')
      .match({ coach_id: id, is_active: true });
    
    if (role !== 'super_admin') {
      batchesQuery = batchesQuery.eq('academy_id', academyId);
    }
    const { data: batches } = await batchesQuery;

    const hasBatch = (batches || []).some(b => {
      const isDayMatch = b.days?.includes(dayName) || (typeof b.time_slot === 'string' && b.time_slot.includes(dayName.slice(0, 3)));
      if (!isDayMatch) return false;

      const match = (b.time_slot || '').toLowerCase().match(/(\d{1,2}):(\d{2})\s*(am|pm)/);
      if (match) {
        let bHours = parseInt(match[1], 10);
        if (match[3] === 'pm' && bHours < 12) bHours += 12;
        if (match[3] === 'am' && bHours === 12) bHours = 0;
        const bMins = parseInt(match[2], 10);
        
        const demoTotalMins = d.getHours() * 60 + d.getMinutes();
        const batchTotalMins = bHours * 60 + bMins;
        // Use 30 min buffer for back-to-back 30-min slots
        return Math.abs(demoTotalMins - batchTotalMins) < 30;
      }
      return false;
    });

    if (hasBatch) return sendSuccess(res, { available: false, reason: 'Coach already has a class scheduled at this time.' });

    // 4. Check for Existing Demo Conflicts (±30 mins overlap)
    const startRange = new Date(d.getTime() - 29 * 60000).toISOString();
    const endRange = new Date(d.getTime() + 29 * 60000).toISOString();
    
    let demosQuery = req.supabase!
      .from('demos')
      .select('id')
      .match({ coach_id: id, status: 'SCHEDULED' })
      .gte('demo_time', startRange)
      .lte('demo_time', endRange);
    
    if (role !== 'super_admin') {
      demosQuery = demosQuery.eq('academy_id', academyId);
    }
    const { data: existingDemos } = await demosQuery;

    if (existingDemos && existingDemos.length > 0) {
      return sendSuccess(res, { available: false, reason: 'Coach already has a demo scheduled at this time.' });
    }
    
    // 5. Check for Reported Absences
    const dateOnly = d.toISOString().split('T')[0];
    let absenceQuery = req.supabase!.from('coach_absences').select('id').match({ coach_id: id, absence_date: dateOnly });
    if (role !== 'super_admin') {
      absenceQuery = absenceQuery.eq('academy_id', academyId);
    }
    const { data: absence } = await absenceQuery.maybeSingle();
    if (absence) {
      return sendSuccess(res, { available: false, reason: 'Coach has reported absence for this date.' });
    }

    sendSuccess(res, { available: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message);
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
    
    let coachQuery = req.supabase!.from('coaches').select('availability_status').eq('id', id);
    if (role !== 'super_admin') {
      coachQuery = coachQuery.eq('academy_id', academyId);
    }
    const { data: coach } = await coachQuery.single();
    
    // Fetch base data
    let availQuery = req.supabase!.from('coach_availability').select('*').match({ coach_id: id, is_available: true, is_class: false });
    let batchesQuery = req.supabase!.from('batches').select('time_slot, days').match({ coach_id: id, is_active: true });
    let demosQuery = req.supabase!.from('demos').select('demo_time').match({ coach_id: id, status: 'SCHEDULED' });

    if (role !== 'super_admin') {
      availQuery = availQuery.eq('academy_id', academyId);
      batchesQuery = batchesQuery.eq('academy_id', academyId);
      demosQuery = demosQuery.eq('academy_id', academyId);
    }

    const [availRes, batchesRes, demosRes] = await Promise.all([
      availQuery,
      batchesQuery,
      demosQuery
    ]);

    const availability = availRes.data || [];
    const batches = batchesRes.data || [];
    const demos = demosRes.data || [];

    const suggestions: string[] = [];
    let checkDate = new Date();
    checkDate.setMinutes(0, 0, 0); // Start from current hour

    // Look ahead 7 days
    for (let i = 0; i < 168 && suggestions.length < 5; i++) {
      checkDate = new Date(new Date().getTime() + (i + 1) * 60 * 60000); // Start from next hour
      const day = checkDate.getDay();
      const tStr = checkDate.toTimeString().slice(0, 5);
      const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day];

      // Check manual availability
      const isManualAvail = (availability || []).some(s => s.day_of_week === day && s.start_time <= tStr && s.end_time > tStr);
      
      // If not manually available and not globally marked "Available", skip
      if (!isManualAvail && coach?.availability_status !== 'Available') continue;

      // Check batches
      const hasBatch = (batches || []).some(b => {
        const isDayMatch = b.days?.includes(dayName) || (typeof b.time_slot === 'string' && b.time_slot.includes(dayName.slice(0, 3)));
        if (!isDayMatch) return false;
        const match = (b.time_slot || '').toLowerCase().match(/(\d{1,2}):(\d{2})\s*(am|pm)/);
        if (match) {
          let bH = parseInt(match[1], 10);
          if (match[3] === 'pm' && bH < 12) bH += 12;
          if (match[3] === 'am' && bH === 12) bH = 0;
          
          const checkMins = checkDate.getHours() * 60 + checkDate.getMinutes();
          const batchMins = bH * 60 + parseInt(match[2], 10);
          return Math.abs(checkMins - batchMins) < 60; // 1 hour buffer
        }
        return false;
      });
      if (hasBatch) continue;

      // Check demos
      const hasDemo = (demos || []).some(d => {
        const dDate = new Date(d.demo_time);
        const checkMins = checkDate.getTime();
        const demoMins = dDate.getTime();
        return Math.abs(checkMins - demoMins) < 45 * 60000; // 45 min buffer
      });
      if (hasDemo) continue;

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
      .select('id, name, email, phone, specialization, experience_years, time_slot, username, academy_id, availability_status, is_frozen, created_at')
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
        .select('id, name, email, phone, specialization, experience_years, time_slot, username, academy_id, availability_status, is_frozen, created_at')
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




