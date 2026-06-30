import { Router } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import { sendSuccess, sendError } from '../utils/response';
import { cacheMiddleware, clearCache } from '../utils/cache';

const router = Router();

// GET all batches
router.get('/', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res) => {
  try {
    const { academyId } = req;
    
    let query = req.supabase!
      .from('batches')
      .select('*, coaches(name, email)')
      .eq('academy_id', academyId);

    if (req.role === 'Coach' && req.user) {
      const { data: staffData } = await req.supabase!
        .from('staff')
        .select('username')
        .eq('id', req.user.id)
        .maybeSingle();

      const username = staffData?.username || req.user.username || (req.user as any).email?.split('@')[0];
      if (username) {
        const { data: coach } = await req.supabase!
          .from('coaches')
          .select('id')
          .match({ username, academy_id: academyId })
          .maybeSingle();
        if (coach) {
          query = query.eq('coach_id', coach.id);
        } else {
          return sendSuccess(res, [], 'No batches found for this coach');
        }
      } else {
        return sendSuccess(res, [], 'No batches found for this coach');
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
        return sendSuccess(res, [], 'No batches found for this manager');
      }
      query = query.in('branch_id', managerBranchIds);
    }

    // Get batches and their coach names
    const { data: batches, error } = await query.order('created_at', { ascending: false });

    if (error) throw error;

    // Get student counts for all batches in this academy
    const { data: studentCounts, error: countErr } = await req.supabase!
      .from('students')
      .select('batch_id')
      .eq('academy_id', academyId)
      .not('batch_id', 'is', null);

    if (countErr) throw countErr;

    // Map counts to batches
    const countsMap = (studentCounts || []).reduce((acc: any, s: any) => {
      acc[s.batch_id] = (acc[s.batch_id] || 0) + 1;
      return acc;
    }, {});

    const enrichedBatches = (batches || []).map(b => ({
      ...b,
      student_count: countsMap[b.id] || 0
    }));

    sendSuccess(res, enrichedBatches, 'Batches retrieved successfully');
  } catch (err: any) {
    console.error('[Batches GET Error]', err);
    sendError(res, 'Unable to load batches. Please try again.', 500);
  }
});

// GET one batch
router.get('/:id', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('batches')
      .select('*, coaches(name)')
      .match({ id, academy_id: academyId })
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Batch not found', 404);
    sendSuccess(res, data, 'Batch retrieved successfully');
  } catch (err: any) {
    console.error('[Batch GET Error]', err);
    sendError(res, 'Unable to load batch details.', 500);
  }
});

// GET members of a batch (students enrolled + session info)
router.get('/:id/members', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { academyId } = req;

    const { data, error } = await req.supabase!
      .from('students')
      .select('id, name, age, level, rating, total_sessions, sessions_used, phone, parent_name')
      .match({ batch_id: id, academy_id: academyId })
      .order('name');

    if (error) throw error;

    // Enrich with session status
    const enriched = (data || []).map((s: any) => ({
      ...s,
      sessions_remaining: s.total_sessions > 0 ? Math.max(0, s.total_sessions - s.sessions_used) : null,
      session_status: s.total_sessions === 0 ? 'NO_PACKAGE' 
        : s.sessions_used >= s.total_sessions ? 'EXHAUSTED' 
        : (s.total_sessions - s.sessions_used) <= 2 ? 'LOW' 
        : 'ACTIVE'
    }));

    sendSuccess(res, enriched, 'Batch members retrieved successfully');
  } catch (err: any) {
    console.error('[Batch Members GET Error]', err);
    sendError(res, 'Unable to load batch members.', 500);
  }
});

// CREATE batch
router.post('/', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const { 
      name, level, time_slot, capacity, coach_id, days, branch_id, schedule_description, max_students,
      billing_charges_mode, session_charge, carry_forward_policy
    } = req.body;
    const { academyId } = req;

    if (!name) return sendError(res, 'Batch name is required', 400);

    // Trial Limit Check
    if (req.academy?.subscription_status === 'trial') {
      const { count, error: countErr } = await req.supabase!
        .from('batches')
        .select('*', { count: 'exact', head: true })
        .eq('academy_id', academyId);
      
      if (countErr) throw countErr;
      if (count && count >= 5) {
        return sendError(res, 'Trial limit reached: Maximum 5 batches allowed. Please upgrade your plan.', 403);
      }
    }

    const { data, error } = await req.supabase!
      .from('batches')
      .insert([{ 
          name, 
          level, 
          time_slot, 
          capacity: capacity || max_students, 
          coach_id, 
          academy_id: academyId,
          days: days || [],
          branch_id,
          schedule_description,
          is_active: true,
          billing_charges_mode: billing_charges_mode || 'RECURRING_SESSIONS',
          session_charge: session_charge || 0,
          carry_forward_policy: carry_forward_policy || 'NOT_ALLOWED'
      }])
      .select()
      .single();

    if (error) throw error;
    await clearCache(academyId as string, '/api/batches');
    sendSuccess(res, data, 'Batch created successfully', 201);
  } catch (err: any) {
    console.error('[Create Batch Error]', err);
    sendError(res, 'Failed to create batch. Please check details and try again.', 500);
  }
});

// UPDATE batch
router.put('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    // Whitelist allowed fields to prevent academy_id/id overwrite
    const ALLOWED_FIELDS = ['name', 'level', 'time_slot', 'capacity', 'coach_id', 'days', 'is_active', 'branch_id', 'schedule_description', 'billing_charges_mode', 'session_charge', 'carry_forward_policy'];
    const updates: Record<string, any> = {};
    ALLOWED_FIELDS.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    if (Object.keys(updates).length === 0) {
      return sendError(res, 'No valid fields to update', 400);
    }

    const { data, error } = await req.supabase!
      .from('batches')
      .update(updates)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    await clearCache(academyId as string, '/api/batches');
    sendSuccess(res, data, 'Batch updated successfully');
  } catch (err: any) {
    console.error('[Update Batch Error]', err);
    sendError(res, 'Failed to update batch. Please try again.', 500);
  }
});

// TOGGLE batch active status
router.patch('/:id/toggle', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { academyId } = req;

    // Get current status
    const { data: batch, error: fetchErr } = await req.supabase!
      .from('batches')
      .select('is_active')
      .match({ id, academy_id: academyId })
      .single();

    if (fetchErr || !batch) return sendError(res, 'Batch not found', 404);

    const { data, error } = await req.supabase!
      .from('batches')
      .update({ is_active: !batch.is_active })
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    await clearCache(academyId as string, '/api/batches');
    sendSuccess(res, data, `Batch ${data.is_active ? 'activated' : 'deactivated'} successfully`);
  } catch (err: any) {
    console.error('[Toggle Batch Error]', err);
    sendError(res, 'Failed to change batch status. Please try again.', 500);
  }
});

// DELETE batch
router.delete('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { academyId } = req;

    // Unassign students first
    await req.supabase!
      .from('students')
      .update({ batch_id: null })
      .match({ batch_id: id, academy_id: academyId });

    const { error } = await req.supabase!
      .from('batches')
      .delete()
      .match({ id, academy_id: academyId });

    if (error) throw error;
    await clearCache(academyId as string, '/api/batches');
    sendSuccess(res, null, 'Batch deleted successfully');
  } catch (err: any) {
    console.error('[Delete Batch Error]', err);
    sendError(res, 'Failed to delete batch. Please try again.', 500);
  }
});
// ── SYLLABUS MANAGEMENT ──

// GET syllabus for a batch
router.get('/:id/syllabus', requireAuth, cacheMiddleware(300), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('batch_syllabus')
      .select('*')
      .match({ batch_id: id, academy_id: academyId })
      .order('created_at', { ascending: true });

    if (error) throw error;
    sendSuccess(res, data, 'Batch syllabus retrieved');
  } catch (err: any) {
    console.error('[Batch Syllabus GET Error]', err);
    sendError(res, 'Unable to load syllabus.', 500);
  }
});

// ADD topic to syllabus
router.post('/:id/syllabus', requireAuth, requireRole('COACH'), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { topic } = req.body;
    const { academyId } = req;

    if (!topic) return sendError(res, 'Topic description is required', 400);

    const { data, error } = await req.supabase!
      .from('batch_syllabus')
      .insert([{ 
          batch_id: id, 
          academy_id: academyId, 
          topic, 
          status: 'COMPLETED',
          completed_at: new Date().toISOString()
      }])
      .select()
      .single();

    if (error) throw error;
    await clearCache(academyId as string, '/api/batches');
    sendSuccess(res, data, 'Syllabus topic added', 201);
  } catch (err: any) {
    console.error('[Add Syllabus Error]', err);
    sendError(res, 'Failed to add syllabus topic. Please try again.', 500);
  }
});

// UPDATE topic status
router.patch('/syllabus/:syllabusId', requireAuth, requireRole('COACH'), async (req: AuthRequest, res) => {
  try {
    const { syllabusId } = req.params;
    const { status } = req.body;
    const { academyId } = req;

    const updates: any = { status };
    if (status === 'COMPLETED') {
      updates.completed_at = new Date().toISOString();
    } else {
      updates.completed_at = null;
    }

    const { data, error } = await req.supabase!
      .from('batch_syllabus')
      .update(updates)
      .match({ id: syllabusId, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    await clearCache(academyId as string, '/api/batches');
    sendSuccess(res, data, 'Syllabus status updated');
  } catch (err: any) {
    console.error('[Update Syllabus Error]', err);
    sendError(res, 'Failed to update topic status. Please try again.', 500);
  }
});

// DELETE topic
router.delete('/syllabus/:syllabusId', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const { syllabusId } = req.params;
    const { academyId } = req;

    const { error } = await req.supabase!
      .from('batch_syllabus')
      .delete()
      .match({ id: syllabusId, academy_id: academyId });

    if (error) throw error;
    await clearCache(academyId as string, '/api/batches');
    sendSuccess(res, null, 'Topic removed from syllabus');
  } catch (err: any) {
    console.error('[Delete Syllabus Error]', err);
    sendError(res, 'Failed to remove topic. Please try again.', 500);
  }
});

export default router;

