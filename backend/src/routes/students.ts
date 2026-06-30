import { Router, Response } from 'express';
import { z } from 'zod';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import { sendSuccess, sendError } from '../utils/response';
import { messagingService } from '../services/messaging';
import { cacheMiddleware, clearCache } from '../utils/cache';

const router = Router();

// ── VALIDATION SCHEMAS ──
const StudentSchema = z.object({
  name: z.string().min(2).max(100),
  age: z.number().min(3).max(120).optional().nullable(),
  parent_name: z.string().max(100).optional().nullable().default('Parent'),
  phone: z.string().regex(/^\+?[\d\s\-().]{7,20}$/, 'Invalid phone format'),
  email: z.string().email().or(z.literal('')).optional().nullable(),
  level: z.string().max(50).optional().default('Beginner'),
  rating: z.number().min(100).max(3500).optional().default(800),
  lichess_username: z.string().max(100).optional().nullable(),
  fide_id: z.string().max(50).optional().nullable(),
  batch_id: z.string().uuid().optional().nullable(),
  coach_id: z.string().uuid().optional().nullable(),
  branch_id: z.string().uuid().optional().nullable(),
  session_rate: z.number().min(0).optional().default(0),
});

const BulkStudentSchema = z.object({
  students: z.array(z.object({
    name: z.string().min(2).max(100),
    age: z.union([z.number(), z.string()]).optional().nullable(),
    parent_name: z.string().optional(),
    parentName: z.string().optional(),
    phone: z.string().optional().nullable(),
    email: z.string().optional().nullable(),
    level: z.string().max(50).optional(),
    rating: z.number().optional(),
    session_rate: z.number().optional(),
    sessionRate: z.number().optional(),
  })).min(1, 'At least one student is required'),
});


// GET all students (Tenant isolated via RLS)
router.get('/', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { lead_id } = req.query;
    let query = req.supabase!
      .from('students')
      .select('*, batches(name), coaches(name)')
      .eq('academy_id', academyId)
      .eq('is_archived', false);

    if (lead_id) query = query.eq('lead_id', lead_id as string);

    if (req.role === 'Coach' && req.user) {
      const { data: staffData } = await req.supabase!
        .from('staff')
        .select('username, email')
        .eq('id', req.user.id)
        .maybeSingle();

      const username = staffData?.username || req.user.username || (req.user as any).email?.split('@')[0];
      const userEmail = staffData?.email || req.user.email;
      
      let coach: { id: string } | null = null;
      if (username) {
        const { data } = await req.supabase!
          .from('coaches')
          .select('id')
          .match({ username, academy_id: academyId })
          .maybeSingle();
        coach = data;
      }
      if (!coach && userEmail) {
        const { data } = await req.supabase!
          .from('coaches')
          .select('id')
          .match({ email: userEmail, academy_id: academyId })
          .maybeSingle();
        coach = data;
      }

      if (coach) {
        const { data: coachBatches } = await req.supabase!
          .from('batches')
          .select('id')
          .eq('coach_id', coach.id);
        const batchIds = (coachBatches || []).map(b => b.id);
        
        if (batchIds.length > 0) {
          query = query.or(`coach_id.eq.${coach.id},batch_id.in.(${batchIds.join(',')})`);
        } else {
          query = query.eq('coach_id', coach.id);
        }
      } else {
        return sendSuccess(res, [], 'No students found for this coach');
      }
    }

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

      if (managerBranchIds.length === 0) {
        return sendSuccess(res, [], 'No students found for this manager');
      }

      const { data: managerBatches } = await req.supabase!
        .from('batches')
        .select('id')
        .in('branch_id', managerBranchIds);
      
      const batchIds = (managerBatches || []).map(b => b.id);

      if (batchIds.length > 0) {
        query = query.or(`branch_id.in.(${managerBranchIds.join(',')}),batch_id.in.(${batchIds.join(',')})`);
      } else {
        query = query.in('branch_id', managerBranchIds);
      }
    }

    const { data, error } = await query;
    if (error) throw error;
    sendSuccess(res, data, 'Students retrieved successfully');
  } catch (err: unknown) {
    console.error('[Students GET Error]', err);
    sendError(res, 'Unable to load students. Please try again.', 500);
  }
});

// GET all archived students
router.get('/archived', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    
    let query = req.supabase!
      .from('students')
      .select('*, batches(name), coaches(name)')
      .eq('academy_id', academyId)
      .eq('is_archived', true);

    if (req.role === 'Coach' && req.user) {
      const { data: staffData } = await req.supabase!
        .from('staff')
        .select('username, email')
        .eq('id', req.user.id)
        .maybeSingle();

      const username = staffData?.username || req.user.username || (req.user as any).email?.split('@')[0];
      const userEmail = staffData?.email || req.user.email;

      let coach: { id: string } | null = null;
      if (username) {
        const { data } = await req.supabase!
          .from('coaches')
          .select('id')
          .match({ username, academy_id: academyId })
          .maybeSingle();
        coach = data;
      }
      if (!coach && userEmail) {
        const { data } = await req.supabase!
          .from('coaches')
          .select('id')
          .match({ email: userEmail, academy_id: academyId })
          .maybeSingle();
        coach = data;
      }

      if (coach) {
        const { data: coachBatches } = await req.supabase!
          .from('batches')
          .select('id')
          .eq('coach_id', coach.id);
        const batchIds = (coachBatches || []).map(b => b.id);
        
        if (batchIds.length > 0) {
          query = query.or(`coach_id.eq.${coach.id},batch_id.in.(${batchIds.join(',')})`);
        } else {
          query = query.eq('coach_id', coach.id);
        }
      } else {
        return sendSuccess(res, [], 'No students found for this coach');
      }
    }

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

      if (managerBranchIds.length === 0) {
        return sendSuccess(res, [], 'No students found for this manager');
      }

      const { data: managerBatches } = await req.supabase!
        .from('batches')
        .select('id')
        .in('branch_id', managerBranchIds);
      
      const batchIds = (managerBatches || []).map(b => b.id);

      if (batchIds.length > 0) {
        query = query.or(`branch_id.in.(${managerBranchIds.join(',')}),batch_id.in.(${batchIds.join(',')})`);
      } else {
        query = query.in('branch_id', managerBranchIds);
      }
    }

    const { data, error } = await query;

    if (error) throw error;
    sendSuccess(res, data, 'Archived students retrieved successfully');
  } catch (err: unknown) {
    console.error('[Archived Students GET Error]', err);
    sendError(res, 'Unable to load archived students. Please try again.', 500);
  }
});

// GET at-risk students based on attendance (Last 30 Days)
router.get('/at-risk', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    
    // 1. Get the academy's risk threshold
    const { data: academyData, error: acdErr } = await req.supabase!
      .from('academies')
      .select('attendance_risk_threshold_percent')
      .eq('id', academyId)
      .single();
      
    if (acdErr) throw acdErr;
    const threshold = academyData?.attendance_risk_threshold_percent ?? 75;

    // 2. Fetch attendance for last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const { data: attendanceData, error: attErr } = await req.supabase!
      .from('attendance')
      .select('student_id, status, date, students(name, parent_name, phone)')
      .eq('academy_id', academyId)
      .gte('date', thirtyDaysAgo.toISOString().split('T')[0]);

    if (attErr) throw attErr;

    // 3. Aggregate and compute percentage
    const stats: Record<string, { total: number; present: number; student_id: string; name: string; phone: string }> = {};
    
    (attendanceData || []).forEach((record: any) => {
      const sid = record.student_id;
      if (!stats[sid]) {
        stats[sid] = {
          student_id: sid,
          total: 0,
          present: 0,
          name: record.students?.name || 'Unknown',
          phone: record.students?.phone || ''
        };
      }
      stats[sid].total += 1;
      if (record.status === 'PRESENT') {
        stats[sid].present += 1;
      }
    });

    // 4. Filter by threshold
    const atRiskStudents = Object.values(stats).map(s => ({
      ...s,
      attendancePercentage: s.total > 0 ? Math.round((s.present / s.total) * 100) : 0
    })).filter(s => s.total > 0 && s.attendancePercentage < threshold);

    sendSuccess(res, { threshold, atRiskStudents }, 'At-risk students retrieved');
  } catch (err: unknown) {
    console.error('[At-Risk Students GET Error]', err);
    sendError(res, 'Unable to fetch at-risk students. Please try again later.', 500);
  }
});

// GET one student (Tenant isolated via RLS)
router.get('/:id', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('students')
      .select('*, batches(name), coaches(name)')
      .match({ id, academy_id: academyId })
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Student not found', 404);
    sendSuccess(res, data, 'Student retrieved successfully');
  } catch (err: unknown) {
    console.error('[Student GET Error]', err);
    sendError(res, 'Unable to load the student details. Please try again.', 500);
  }
});

// CREATE student (Validated + RLS)
router.post('/', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const validation = StudentSchema.safeParse(req.body);
    if (!validation.success) {
      return sendError(res, validation.error.issues[0].message, 400);
    }

    const academyId = req.academyId;

    // Trial Limit Check
    if (req.academy?.subscription_status === 'trial') {
      const { count, error: countErr } = await req.supabase!
        .from('students')
        .select('*', { count: 'exact', head: true })
        .eq('academy_id', academyId);
      
      if (countErr) throw countErr;
      if ((count || 0) >= 5) {
        return sendError(res, 'Trial limit reached: Maximum 5 students allowed. Upgrade to Pro for unlimited access.', 403);
      }
    }

    const { data, error } = await req.supabase!
      .from('students')
      .insert([{ 
          ...validation.data,
          academy_id: academyId 
      }])
      .select()
      .single();

    if (error) throw error;

    if (data.phone || data.email) {
      messagingService.send({
        to: (data.phone || data.email) as string,
        academyId: academyId as string,
        type: 'whatsapp',
        body: `Welcome to Imperial Chess Academy, ${data.name}! We're excited to have you on board.`
      }).catch(e => console.error('[Student Creation Alert Error]', e.message));
    }

    await clearCache(academyId as string, '/api/students');
    sendSuccess(res, data, 'Student created successfully', 201);
  } catch (err: unknown) {
    console.error('[Student Create Error]', err);
    sendError(res, 'Failed to create the student. Please check the provided details and try again.', 500);
  }
});

// CONVERT lead to student (Validated + RLS)
router.post('/convert', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const validation = StudentSchema.extend({
      lead_id: z.string().uuid()
    }).safeParse(req.body);

    if (!validation.success) {
      return sendError(res, validation.error.issues[0].message, 400);
    }

    const academyId = req.academyId;

    // Trial Limit Check
    if (req.academy?.subscription_status === 'trial') {
      const { count, error: countErr } = await req.supabase!
        .from('students')
        .select('*', { count: 'exact', head: true })
        .eq('academy_id', academyId);
      
      if (countErr) throw countErr;
      if ((count || 0) >= 5) {
        return sendError(res, 'Trial limit reached: Maximum 5 students allowed. Upgrade to Pro to convert leads.', 403);
      }
    }

    const { data, error } = await req.supabase!
      .from('students')
      .insert([{ 
          ...validation.data,
          academy_id: academyId 
      }])
      .select()
      .single();

    if (error) throw error;

    await req.supabase!.from('leads')
      .update({ stage: 'CONVERTED' })
      .match({ id: validation.data.lead_id, academy_id: academyId });

    await clearCache(academyId as string, '/api/students');
    await clearCache(academyId as string, '/api/leads');
    sendSuccess(res, data, 'Lead converted to student successfully', 201);
  } catch (err: unknown) {
    console.error('[Student Convert Error]', err);
    sendError(res, 'Could not convert the lead into a student. Please try again.', 500);
  }
});

// Update student profile (Validated + RLS)
router.put('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
      const { id } = req.params;
      const { academyId } = req;
      const validation = StudentSchema.partial().safeParse(req.body);

      if (!validation.success) {
        return sendError(res, validation.error.issues[0].message, 400);
      }

      if (Object.keys(validation.data).length === 0) {
        return sendError(res, 'No valid fields provided for update', 400);
      }

      const { data, error } = await req.supabase!
          .from('students')
          .update(validation.data)
          .match({ id, academy_id: academyId })
          .select()
          .single();

      if (error) throw error;
      if (!data) return sendError(res, 'Student not found', 404);

      await clearCache(academyId as string, '/api/students');
      sendSuccess(res, data, 'Student profile updated successfully');
  } catch (err: unknown) {
      console.error('[Student Update Error]', err);
      sendError(res, 'Failed to update student details. Please try again.', 500);
  }
});

// Bulk create students (Import feature)
router.post('/bulk', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const validation = BulkStudentSchema.safeParse(req.body);
    if (!validation.success) {
      const error = validation.error.issues[0];
      const path = error.path.join('.');
      const msg = path ? `${path}: ${error.message}` : error.message;
      return sendError(res, msg, 400);
    }

    const { students } = validation.data;
    const { academyId } = req;

    const mappedStudents = students.map(s => ({
      name: s.name,
      age: typeof s.age === 'string' ? parseInt(s.age) : s.age,
      parent_name: s.parentName || s.parent_name || 'Parent',
      phone: s.phone ? String(s.phone) : '',
      email: s.email || '',
      level: s.level || 'Beginner',
      rating: s.rating || 800,
      session_rate: s.session_rate || s.sessionRate || 0,
      academy_id: academyId,
      created_at: new Date().toISOString()
    }));

    // Trial Limit Check
    if (req.academy?.subscription_status === 'trial') {
      const { count, error: countErr } = await req.supabase!
        .from('students')
        .select('*', { count: 'exact', head: true })
        .eq('academy_id', academyId);
      
      if (countErr) throw countErr;
      const currentCount = count || 0;
      if (currentCount + mappedStudents.length > 5) {
        return sendError(res, `Trial limit exceeded: You can only add ${5 - currentCount} more students. Upgrade to Pro for bulk imports.`, 403);
      }
    }

    const { data, error } = await req.supabase!
      .from('students')
      .insert(mappedStudents)
      .select();

    if (error) throw error;

    if (data && data.length > 0) {
      data.forEach(s => {
        if (s.phone || s.email) {
          messagingService.send({
            to: (s.phone || s.email) as string,
            academyId: academyId as string,
            type: 'whatsapp',
            body: `Welcome to Imperial Chess Academy, ${s.name}! Your account has been registered.`
          }).catch((e: Error) => console.error('[Bulk Student Alert Error]', e.message));
        }
      });
      await clearCache(academyId as string, '/api/students');
    }

    sendSuccess(res, data, `${data.length} students imported successfully`, 201);
  } catch (err: unknown) {
    console.error('[Bulk Student Import Error]', err);
    sendError(res, 'We encountered an error while importing students. Please verify the format and try again.', 500);
  }
});


// DELETE student (Hard Delete)
router.delete('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { error } = await req.supabase!
      .from('students')
      .delete()
      .match({ id, academy_id: academyId });

    if (error) throw error;
    
    await clearCache(academyId as string, '/api/students');
    sendSuccess(res, null, 'Student deleted successfully');
  } catch (err: unknown) {
    console.error('[Student Delete Error]', err);
    sendError(res, 'Could not delete the student. Please try again.', 500);
  }
});

// ARCHIVE student (Soft Delete)
router.patch('/:id/archive', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    
    // First remove from any active batches to stop updates
    await req.supabase!
      .from('students')
      .update({ is_archived: true, batch_id: null })
      .match({ id, academy_id: academyId });

    await clearCache(academyId as string, '/api/students');
    sendSuccess(res, null, 'Student archived successfully');
  } catch (err: unknown) {
    console.error('[Student Archive Error]', err);
    sendError(res, 'Failed to archive student. Please try again.', 500);
  }
});

// RESTORE student
router.patch('/:id/restore', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    
    await req.supabase!
      .from('students')
      .update({ is_archived: false })
      .match({ id, academy_id: academyId });

    await clearCache(academyId as string, '/api/students');
    sendSuccess(res, null, 'Student restored successfully');
  } catch (err: unknown) {
    console.error('[Student Restore Error]', err);
    sendError(res, 'Failed to restore student. Please try again.', 500);
  }
});

export default router;

