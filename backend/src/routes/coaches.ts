import { Router, Response } from 'express';
import { supabase as supabaseAdmin } from '../config/supabase';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import bcrypt from 'bcryptjs';
import { sendSuccess, sendError } from '../utils/response';
import { z } from 'zod';
import { fromZodError } from 'zod-validation-error';
import { cacheMiddleware, clearCache } from '../utils/cache';

const router = Router();

const CoachSchema = z.object({
  first_name: z.string().min(1, 'First name is required').max(100),
  middle_name: z.string().max(100).optional().nullable(),
  last_name: z.string().min(1, 'Last name is required').max(100),
  name: z.string().min(2, 'Name must be at least 2 characters').max(100).optional().nullable(),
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
  password: z.string().min(6, 'Password must be at least 6 characters').optional().nullable(),
  branch_id: z.string().uuid().optional().nullable(),
  role: z.enum(['Admin', 'Manager', 'Coach', 'Student']).default('Coach'),
  dob: z.string().max(50).optional().nullable(),
  gender: z.string().max(50).optional().nullable(),
  address_line1: z.string().optional().nullable(),
  address_line2: z.string().optional().nullable(),
  country: z.string().max(100).optional().nullable(),
  province: z.string().max(100).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  postcode: z.string().max(20).optional().nullable(),
  latitude: z.string().max(50).optional().nullable(),
  longitude: z.string().max(50).optional().nullable(),
});

function parseTimeToMinutesHelper(timeStr: string): number {
  if (!timeStr) return 0;
  const parts = timeStr.split(':');
  const h = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  return h * 60 + m;
}

function formatMinutesToTimeHelper(m: number): string {
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00`;
}

function generate30MinSlotsHelper(academyId: string, coachId: string, dayOfWeek: number, startTimeStr: string, endTimeStr: string) {
  const startMins = parseTimeToMinutesHelper(startTimeStr);
  const endMins = parseTimeToMinutesHelper(endTimeStr);
  const slots = [];
  for (let m = startMins; m < endMins; m += 30) {
    slots.push({
      academy_id: academyId,
      coach_id: coachId,
      day_of_week: dayOfWeek,
      start_time: formatMinutesToTimeHelper(m),
      end_time: formatMinutesToTimeHelper(m + 30),
      is_available: true,
      is_class: false
    });
  }
  return slots;
}


router.get('/', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data: coaches, error } = await req.supabase!
      .from('coaches')
      .select('*')
      .eq('academy_id', academyId)
      .eq('is_archived', false);

    if (error) throw error;

    const { data: staffData } = await req.supabase!
      .from('staff')
      .select('username, role')
      .eq('academy_id', academyId);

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

    const thirtyMinsAgo = new Date(now.getTime() - 30 * 60000).toISOString();
    const nowISO = now.toISOString();
    const { data: currentDemos } = await req.supabase!
      .from('demos')
      .select('coach_id')
      .match({ status: 'SCHEDULED', academy_id: academyId })
      .gte('demo_time', thirtyMinsAgo)
      .lte('demo_time', nowISO);

    const todayStr = now.toISOString().split('T')[0];
    const { data: todayAbsences } = await req.supabase!
      .from('coach_absences')
      .select('coach_id')
      .match({ absence_date: todayStr, academy_id: academyId });

    const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dayOfWeek];

    let enrichedCoaches = (coaches || []).map(coach => {
      // Respect manual status if set to something restrictive
      let currentStatus = coach.availability_status || 'Available';
      
      const slot = (availability || []).find(s => {
        const start = (s.start_time || '').slice(0, 5);
        const end = (s.end_time || '').slice(0, 5);
        return s.coach_id === coach.id && start <= currentTime && end > currentTime;
      });
      if (slot) {
        if (slot.is_class) {
          currentStatus = 'Class';
        } else if (slot.is_available) {
          if (currentStatus !== 'Class' && currentStatus !== 'Demo') {
            currentStatus = 'Available';
          }
        } else {
          currentStatus = 'Not Available';
        }
      } else {
        currentStatus = 'Not Available';
      }
      
      const activeBatch = (batches || []).find(b => b.coach_id === coach.id && b.days?.includes(dayName) && (() => {
        const [start, end] = (b.time_slot || '').split('-');
        return start && end && currentTime >= start && currentTime < end;
      })());
      if (activeBatch) currentStatus = 'Class';
      
      // If currently in a scheduled demo, mark as Demo (Yellow)
      if ((currentDemos || []).find(d => d.coach_id === coach.id)) {
        currentStatus = 'Demo';
      }

      // If today is an absence date, override status to 'Not Available'
      const isAbsentToday = (todayAbsences || []).some(a => a.coach_id === coach.id);
      if (isAbsentToday) {
        currentStatus = 'Not Available';
      }

      const staffMember = (staffData || []).find(s => s.username === coach.username);
      const role = staffMember ? staffMember.role : 'Coach';
      
      return { ...coach, availability_status: currentStatus, role };
    });

    if (req.role === 'Manager' && req.user) {
      const { data: allBranches } = await req.supabase!
        .from('branches')
        .select('id, address')
        .eq('academy_id', academyId);
      
      const managerBranchIds = (allBranches || []).filter((b: any) => {
        if (!b.address) return false;
        try {
          const addr = typeof b.address === 'string' ? JSON.parse(b.address) : b.address;
          return addr.manager_id === req.user.id;
        } catch { return false; }
      }).map((b: any) => b.id);

      if (managerBranchIds.length > 0) {
        const { data: managerBatches } = await req.supabase!
          .from('batches')
          .select('coach_id')
          .in('branch_id', managerBranchIds);
        const coachIdsFromBatches = (managerBatches || []).map(b => b.coach_id).filter(Boolean);

        enrichedCoaches = enrichedCoaches.filter(c => 
          (c.branch_id && managerBranchIds.includes(c.branch_id)) || coachIdsFromBatches.includes(c.id)
        );
      } else {
        enrichedCoaches = [];
      }
    }

    sendSuccess(res, enrichedCoaches);
  } catch (err: any) {
    console.error('[Coaches GET Error]', err);
    sendError(res, 'Unable to load coaches. Please try again.', 500);
  }
});

// GET all archived coaches
router.get('/archived', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data: coaches, error } = await req.supabase!
      .from('coaches')
      .select('*')
      .eq('academy_id', academyId)
      .eq('is_archived', true);

    if (error) throw error;

    const { data: staffData } = await req.supabase!
      .from('staff')
      .select('username, role')
      .eq('academy_id', academyId);

    const mappedCoaches = (coaches || []).map(coach => {
      const staffMember = (staffData || []).find(s => s.username === coach.username);
      return { ...coach, role: staffMember ? staffMember.role : 'Coach' };
    });

    sendSuccess(res, mappedCoaches);
  } catch (err: any) {
    console.error('[Archived Coaches GET Error]', err);
    sendError(res, 'Unable to load archived coaches. Please try again.', 500);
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

    const { 
      first_name, middle_name, last_name, email, phone, experience_years, 
      specialization, time_slot, available_start_time, available_end_time, 
      password, username, role, dob, gender, address_line1, address_line2, 
      country, province, city, postcode, latitude, longitude, branch_id
    } = val.data;

    const { academyId } = req;
    const authEmail = `${username.toLowerCase()}@coach.chesscrm.com`;
    const finalPassword = password || Math.random().toString(36).substring(2, 12) + 'A1!';
    const finalRole = role || 'Coach';
    const name = [first_name, middle_name, last_name].filter(Boolean).join(' ');

    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: authEmail,
      password: finalPassword,
      email_confirm: true,
      user_metadata: { role: finalRole, academy_id: academyId },
      app_metadata: { role: finalRole, academy_id: academyId }
    });
    if (authError) throw authError;

    const { data, error } = await req.supabase!
      .from('coaches')
      .insert([{ 
        name, email, phone, experience_years, specialization, time_slot, username, academy_id: academyId,
        first_name, middle_name, last_name, dob, gender, address_line1, address_line2,
        country, province, city, postcode, latitude, longitude, branch_id
      }])
      .select('*')
      .single();

    if (error) {
      await supabaseAdmin.auth.admin.deleteUser(authUser.user.id);
      throw error;
    }

    if (available_start_time && available_end_time) {
      const avails = Array.from({length: 7}).flatMap((_, i) => 
        generate30MinSlotsHelper((academyId as string) || '', data.id, i, available_start_time, available_end_time)
      );
      await req.supabase!.from('coach_availability').insert(avails);
    }

    // 4. Sync to staff table for unified login
    const password_hash = await bcrypt.hash(finalPassword, 10);
    await req.supabase!.from('staff').insert({
      academy_id: academyId,
      username: username.toLowerCase(),
      password_hash,
      full_name: name,
      role: finalRole,
      email: email.toLowerCase(),
      phone,
      experience_years: experience_years || 0,
      specialization,
      is_active: true
    });

    await clearCache(academyId as string, '/api/coaches');
    sendSuccess(res, { ...data, role: finalRole }, 'Coach created', 201);
  } catch (err: any) {
    console.error('[Create Coach Error]', err);
    sendError(res, 'Failed to create the coach. Please check details and try again.', 500);
  }
});

router.patch('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { password, available_start_time, available_end_time, role, ...updates } = req.body;

    let resolvedId = id;
    const { data: directCoach } = await req.supabase!.from('coaches').select('id').match({ id, academy_id: academyId }).maybeSingle();
    if (!directCoach) {
      const { data: staff } = await req.supabase!.from('staff').select('username').match({ id, academy_id: academyId }).maybeSingle();
      if (staff) {
        const { data: coachByUsername } = await req.supabase!.from('coaches').select('id').match({ username: staff.username, academy_id: academyId }).maybeSingle();
        if (coachByUsername) {
          resolvedId = coachByUsername.id;
        }
      }
    }

    const { data: coach } = await req.supabase!.from('coaches').select('username, first_name, middle_name, last_name, name').match({ id: resolvedId, academy_id: academyId }).single();
    if (!coach) return sendError(res, 'Coach not found', 404);

    if (password) {
      const { data: users } = await supabaseAdmin.auth.admin.listUsers();
      const user = users.users.find(u => u.email === `${coach.username}@coach.chesscrm.com`);
      if (user) await supabaseAdmin.auth.admin.updateUserById(user.id, { password });

      const password_hash = await bcrypt.hash(password, 10);
      await req.supabase!.from('staff').update({ password_hash }).match({ username: coach.username, academy_id: academyId });
    }

    // Reconstruct name if any name components changed
    if ('first_name' in updates || 'middle_name' in updates || 'last_name' in updates) {
      const firstName = updates.first_name !== undefined ? updates.first_name : coach.first_name;
      const middleName = updates.middle_name !== undefined ? updates.middle_name : coach.middle_name;
      const lastName = updates.last_name !== undefined ? updates.last_name : coach.last_name;
      updates.name = [firstName, middleName, lastName].filter(Boolean).join(' ');
    }

    const { data, error } = await req.supabase!.from('coaches')
      .update(updates)
      .match({ id: resolvedId, academy_id: academyId })
      .select('*')
      .single();
    if (error) throw error;

    if (role) {
      await req.supabase!.from('staff').update({ role }).match({ username: coach.username, academy_id: academyId });
      const { data: users } = await supabaseAdmin.auth.admin.listUsers();
      const user = users.users.find(u => u.email === `${coach.username}@coach.chesscrm.com`);
      if (user) {
        await supabaseAdmin.auth.admin.updateUserById(user.id, {
          user_metadata: { role, academy_id: academyId },
          app_metadata: { role, academy_id: academyId }
        });
      }
    }

    // Update other fields in staff table
    const staffUpdates: any = {};
    if (data.name) staffUpdates.full_name = data.name;
    if (data.email) staffUpdates.email = data.email;
    if (data.phone) staffUpdates.phone = data.phone;
    if (data.experience_years !== undefined) staffUpdates.experience_years = data.experience_years;
    if (data.specialization !== undefined) staffUpdates.specialization = data.specialization;
    if (Object.keys(staffUpdates).length > 0) {
      await req.supabase!.from('staff').update(staffUpdates).match({ username: coach.username, academy_id: academyId });
    }

    if (available_start_time && available_end_time) {
      await req.supabase!.from('coach_availability').delete().match({ coach_id: resolvedId, academy_id: academyId });
      const avails = Array.from({length: 7}).flatMap((_, i) => 
        generate30MinSlotsHelper((academyId as string) || '', resolvedId as string, i, available_start_time, available_end_time)
      );
      await req.supabase!.from('coach_availability').insert(avails);
    }
    
    await clearCache(academyId as string, '/api/coaches');
    sendSuccess(res, { ...data, role: role || 'Coach' });
  } catch (err: any) {
    console.error('[Update Coach Error]', err);
    sendError(res, 'Failed to update coach details. Please try again.', 500);
  }
});

router.put('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { password, available_start_time, available_end_time, role, ...updates } = req.body;
    
    let resolvedId = id;
    const { data: directCoach } = await req.supabase!.from('coaches').select('id').match({ id, academy_id: academyId }).maybeSingle();
    if (!directCoach) {
      const { data: staff } = await req.supabase!.from('staff').select('username').match({ id, academy_id: academyId }).maybeSingle();
      if (staff) {
        const { data: coachByUsername } = await req.supabase!.from('coaches').select('id').match({ username: staff.username, academy_id: academyId }).maybeSingle();
        if (coachByUsername) {
          resolvedId = coachByUsername.id;
        }
      }
    }

    const { data: coach } = await req.supabase!.from('coaches').select('username, first_name, middle_name, last_name, name').match({ id: resolvedId, academy_id: academyId }).single();
    if (!coach) return sendError(res, 'Coach not found', 404);

    // Reconstruct name if name components present
    if ('first_name' in updates || 'middle_name' in updates || 'last_name' in updates) {
      const firstName = updates.first_name !== undefined ? updates.first_name : coach.first_name;
      const middleName = updates.middle_name !== undefined ? updates.middle_name : coach.middle_name;
      const lastName = updates.last_name !== undefined ? updates.last_name : coach.last_name;
      updates.name = [firstName, middleName, lastName].filter(Boolean).join(' ');
    }

    // 1. Update coaches table
    const { data, error } = await req.supabase!.from('coaches')
      .update(updates)
      .match({ id: resolvedId, academy_id: academyId })
      .select('*')
      .single();
    
    if (error) throw error;

    // 2. Update password in Supabase Auth if provided
    if (password) {
      const { data: users } = await supabaseAdmin.auth.admin.listUsers();
      const user = users.users.find(u => u.email === `${coach.username}@coach.chesscrm.com`);
      if (user) {
        await supabaseAdmin.auth.admin.updateUserById(user.id, { password });
      }

      // Also update password_hash in staff table
      const password_hash = await bcrypt.hash(password, 10);
      await req.supabase!.from('staff').update({ password_hash }).match({ username: coach.username, academy_id: academyId });
    }

    // Update other fields in staff table
    const staffUpdates: any = {
      full_name: data.name,
      email: data.email,
      phone: data.phone,
      experience_years: data.experience_years,
      specialization: data.specialization
    };
    if (role) {
      staffUpdates.role = role;
      
      const { data: users } = await supabaseAdmin.auth.admin.listUsers();
      const user = users.users.find(u => u.email === `${coach.username}@coach.chesscrm.com`);
      if (user) {
        await supabaseAdmin.auth.admin.updateUserById(user.id, {
          user_metadata: { role, academy_id: academyId },
          app_metadata: { role, academy_id: academyId }
        });
      }
    }
    await req.supabase!.from('staff').update(staffUpdates).match({ username: coach.username, academy_id: academyId });

    // 3. Update coach_availability if times provided
    if (available_start_time && available_end_time) {
      // Re-insert 7-day default availability
      await req.supabase!.from('coach_availability').delete().match({ coach_id: resolvedId, academy_id: academyId });
      const avails = Array.from({length: 7}).flatMap((_, i) => 
        generate30MinSlotsHelper((academyId as string) || '', resolvedId as string, i, available_start_time, available_end_time)
      );
      await req.supabase!.from('coach_availability').insert(avails);
    }

    await clearCache(academyId as string, '/api/coaches');
    sendSuccess(res, { ...data, role: role || 'Coach' });
  } catch (err: any) {
    console.error('[Update Coach Error]', err);
    sendError(res, 'Failed to update coach details. Please try again.', 500);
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

    await clearCache(academyId as string, '/api/coaches');
    sendSuccess(res, data, 'Coach archived successfully');
  } catch (err: unknown) {
    console.error('[Archive Coach Error]', err);
    sendError(res, 'Failed to archive the coach. Please try again.', 500);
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

    await clearCache(academyId as string, '/api/coaches');
    sendSuccess(res, data, 'Coach restored successfully');
  } catch (err: unknown) {
    console.error('[Restore Coach Error]', err);
    sendError(res, 'Failed to restore the coach. Please try again.', 500);
  }
});

router.post('/:id/send-link', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { data: coach } = await req.supabase!.from('coaches').select('username, email').match({ id, academy_id: academyId }).single();
    if (!coach) return sendError(res, 'Coach not found', 404);
    
    const authEmail = `${coach.username.toLowerCase()}@coach.chesscrm.com`;
    const { error } = await supabaseAdmin.auth.admin.generateLink({
      type: 'recovery',
      email: authEmail
    });
    if (error) throw error;
    
    sendSuccess(res, null, 'Sign-in link sent successfully');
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
    
    await clearCache(academyId as string, '/api/coaches');
    sendSuccess(res, null, 'Deleted');
  } catch (err: unknown) {
    console.error('[Delete Coach Error]', err);
    sendError(res, 'Failed to delete the coach. Please try again.', 500);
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

router.get('/:id/availability-check', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res: Response) => {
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
    console.error('[Availability Check Error]', err);
    sendError(res, 'Unable to check availability at this time.', 500);
  }
});

router.get('/available-at-time', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res: Response) => {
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
    console.error('[Available At Time Error]', err);
    sendError(res, 'Unable to load available coaches.', 500);
  }
});

// Move GET /:id/stats before the generic /:id to ensure it matches first
router.get('/:id/stats', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res: Response) => {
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
    console.error('[Coach Stats Error]', err);
    sendError(res, 'Unable to load coach statistics.', 500);
  }
});

router.get('/:id/suggestions', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId, role } = req;
    const { time } = req.query;
    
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
    
    // Determine start of the search. If time parameter is provided, use it.
    let baseTime = new Date();
    let isSpecificDay = false;
    if (time && typeof time === 'string') {
      baseTime = new Date(time);
      isSpecificDay = true;
    }
    
    // If checking for a specific day, search from the beginning of that day to the end of that day.
    let searchStart = new Date(baseTime);
    let searchEnd = new Date(baseTime);
    
    if (isSpecificDay) {
      // Set searchStart to start of the day (e.g. 00:00:00)
      searchStart.setHours(0, 0, 0, 0);
      // Set searchEnd to end of the day (e.g. 23:59:59)
      searchEnd.setHours(23, 59, 59, 999);
      
      // If the selected day is today, don't suggest past slots
      const today = new Date();
      if (searchStart.toDateString() === today.toDateString()) {
        searchStart = new Date(today);
      }
    } else {
      // Round to the next clean hour or half hour
      if (baseTime.getMinutes() < 30) {
        baseTime.setMinutes(30, 0, 0);
      } else {
        baseTime.setHours(baseTime.getHours() + 1);
        baseTime.setMinutes(0, 0, 0);
      }
      searchStart = baseTime;
      // Search ahead 7 days
      searchEnd = new Date(searchStart.getTime() + 7 * 24 * 60 * 60 * 1000);
    }

    // Generate slots in 30-minute intervals
    const checkDate = new Date(searchStart);
    // Align checkDate to a 30-minute mark
    if (checkDate.getMinutes() > 0 && checkDate.getMinutes() < 30) {
      checkDate.setMinutes(30, 0, 0);
    } else if (checkDate.getMinutes() > 30) {
      checkDate.setHours(checkDate.getHours() + 1);
      checkDate.setMinutes(0, 0, 0);
    }

    while (checkDate.getTime() <= searchEnd.getTime() && suggestions.length < 5) {
      const isAvailable = checkCoachAvailabilityInMemory(availability, batches, demos, absences, checkDate);
      if (isAvailable) {
        suggestions.push(checkDate.toISOString());
      }
      checkDate.setTime(checkDate.getTime() + 30 * 60 * 1000);
    }

    sendSuccess(res, suggestions);
  } catch (err: unknown) {
    console.error('[Suggestions Error]', err);
    sendError(res, 'Unable to generate suggestions at this time.', 500);
  }
});


async function enrichCoachObject(supabase: any, coach: any, academyId: string) {
  if (!coach) return coach;
  const now = new Date();
  const dayOfWeek = now.getDay();
  const currentTime = now.toTimeString().slice(0, 5);
  const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dayOfWeek];
  const thirtyMinsAgo = new Date(now.getTime() - 30 * 60000).toISOString();
  const nowISO = now.toISOString();

  const todayStr = now.toISOString().split('T')[0];

  const [
    { data: availability },
    { data: batches },
    { data: currentDemos },
    { data: todayAbsence }
  ] = await Promise.all([
    supabase.from('coach_availability').select('*').match({ coach_id: coach.id, day_of_week: dayOfWeek, academy_id: academyId }),
    supabase.from('batches').select('coach_id, time_slot, days').match({ coach_id: coach.id, is_active: true, academy_id: academyId }),
    supabase.from('demos')
      .select('coach_id')
      .match({ coach_id: coach.id, status: 'SCHEDULED', academy_id: academyId })
      .gte('demo_time', thirtyMinsAgo)
      .lte('demo_time', nowISO),
    supabase.from('coach_absences')
      .select('id')
      .match({ coach_id: coach.id, absence_date: todayStr, academy_id: academyId })
      .maybeSingle()
  ]);

  let currentStatus = coach.availability_status || 'Available';
  
  const slot = (availability || []).find((s: any) => {
    const start = (s.start_time || '').slice(0, 5);
    const end = (s.end_time || '').slice(0, 5);
    return start <= currentTime && end > currentTime;
  });
  if (slot) {
    if (slot.is_class) {
      currentStatus = 'Class';
    } else if (slot.is_available) {
      if (currentStatus !== 'Class' && currentStatus !== 'Demo') {
        currentStatus = 'Available';
      }
    } else {
      currentStatus = 'Not Available';
    }
  } else {
    currentStatus = 'Not Available';
  }

  const activeBatch = (batches || []).find((b: any) => b.days?.includes(dayName) && (() => {
    const [start, end] = (b.time_slot || '').split('-');
    return start && end && currentTime >= start && currentTime < end;
  })());
  if (activeBatch) currentStatus = 'Class';

  if ((currentDemos || []).length > 0) {
    currentStatus = 'Demo';
  }

  if (todayAbsence) {
    currentStatus = 'Not Available';
  }

  return { ...coach, availability_status: currentStatus };
}


router.get('/:id', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId, role } = req;
    
    // 1. Try to find by Coach ID directly
    let query = req.supabase!.from('coaches')
      .select('*')
      .eq('id', id);
    
    if (role !== 'super_admin') {
      query = query.eq('academy_id', academyId);
    }
    
    const { data: coachData, error: coachError } = await query.maybeSingle();
    
    if (coachError) throw coachError;
    
    if (coachData) {
      const { data: staffData } = await req.supabase!
        .from('staff')
        .select('role')
        .match({ username: coachData.username, academy_id: academyId })
        .maybeSingle();
      const actualRole = staffData ? staffData.role : 'Coach';
      const enriched = await enrichCoachObject(req.supabase!, coachData, academyId || '');
      return sendSuccess(res, { ...enriched, role: actualRole });
    }

    // 2. If not found, check if 'id' is actually a Staff ID
    // Look up staff to get username
    const { data: staffData } = await req.supabase!
      .from('staff')
      .select('username, role')
      .eq('id', id)
      .maybeSingle();

    if (staffData) {
      const { data: coachByUsername, error: usernameError } = await req.supabase!
        .from('coaches')
        .select('*')
        .match({ username: staffData.username, academy_id: academyId })
        .maybeSingle();
      
      if (usernameError) throw usernameError;
      if (coachByUsername) {
        const enriched = await enrichCoachObject(req.supabase!, coachByUsername, academyId || '');
        return sendSuccess(res, { ...enriched, role: staffData.role });
      }
    }

    return sendError(res, 'Coach not found', 404);
  } catch (err: any) {
    console.error('[Coach GET by ID]', err);
    sendError(res, 'Unable to load coach details. Please try again.', 500);
  }
});

export default router;




