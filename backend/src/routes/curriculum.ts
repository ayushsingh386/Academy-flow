import { Router, Response } from 'express';
import { AuthRequest, requireAuth, requireRole } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

/**
 * @route   GET /api/curriculum/modules
 * @desc    Get all curriculum modules for the academy
 * @access  Private
 */
router.get('/modules', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { data, error } = await req.supabase!
      .from('curriculum_modules')
      .select('*')
      .eq('academy_id', req.academyId)
      .order('order_index', { ascending: true });

    if (error) throw error;
    sendSuccess(res, data);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * @route   POST /api/curriculum/modules
 * @desc    Create a new curriculum module
 * @access  Private (Owner, Admin)
 */
router.post('/modules', requireAuth, requireRole(['Owner', 'Admin']), async (req: AuthRequest, res: Response) => {
  try {
    const { data, error } = await req.supabase!
      .from('curriculum_modules')
      .insert([{ ...req.body, academy_id: req.academyId }])
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Module created successfully', 201);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * @route   GET /api/curriculum/progress/:studentId
 * @desc    Get curriculum progress for a specific student
 * @access  Private
 */
router.get('/progress/:studentId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { data, error } = await req.supabase!
      .from('student_curriculum_progress')
      .select('*, module:curriculum_modules(*)')
      .eq('student_id', req.params.studentId)
      .eq('academy_id', req.academyId);

    if (error) throw error;
    sendSuccess(res, data);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * @route   POST /api/curriculum/progress
 * @desc    Update or create student curriculum progress
 * @access  Private (Owner, Admin, Coach)
 */
router.post('/progress', requireAuth, requireRole(['Owner', 'Admin', 'Coach']), async (req: AuthRequest, res: Response) => {
  try {
    const { student_id, module_id, status, coach_notes } = req.body;
    
    if (!student_id || !module_id) {
      return sendError(res, 'student_id and module_id are required', 400);
    }

    const updateData: any = {
      student_id,
      module_id,
      status,
      coach_notes,
      academy_id: req.academyId,
      coach_id: req.user?.id,
    };

    if (status === 'completed') {
      updateData.completed_at = new Date().toISOString();
    } else if (status === 'in_progress') {
      updateData.started_at = new Date().toISOString();
    }

    const { data, error } = await req.supabase!
      .from('student_curriculum_progress')
      .upsert(updateData, { onConflict: 'student_id,module_id' })
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Progress updated successfully');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * @route   PUT /api/curriculum/modules/:id
 * @desc    Update a curriculum module
 * @access  Private (Owner, Admin)
 */
router.put('/modules/:id', requireAuth, requireRole(['Owner', 'Admin']), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { data, error } = await req.supabase!
      .from('curriculum_modules')
      .update({ ...req.body, academy_id: req.academyId, updated_at: new Date().toISOString() })
      .match({ id, academy_id: req.academyId })
      .select()
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Module not found', 404);
    sendSuccess(res, data, 'Module updated successfully');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * @route   DELETE /api/curriculum/modules/:id
 * @desc    Delete a curriculum module
 * @access  Private (Owner, Admin)
 */
router.delete('/modules/:id', requireAuth, requireRole(['Owner', 'Admin']), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { error } = await req.supabase!
      .from('curriculum_modules')
      .delete()
      .match({ id, academy_id: req.academyId });

    if (error) throw error;
    sendSuccess(res, null, 'Module deleted successfully');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

export default router;
