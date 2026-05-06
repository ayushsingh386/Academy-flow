import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

// GET all tasks (Tenant isolated)
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data: tasks, error } = await req.supabase!
      .from('tasks')
      .select('*, leads(student_name)')
      .eq('academy_id', academyId)
      .order('due_date', { ascending: true });

    if (error) throw error;
    sendSuccess(res, tasks, 'Tasks retrieved successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// GET tasks due today
router.get('/today', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const today = new Date().toISOString().split('T')[0];

    const { data: tasks, error } = await req.supabase!
      .from('tasks')
      .select('*, leads(student_name)')
      .eq('academy_id', academyId)
      .gte('due_date', `${today}T00:00:00Z`)
      .lte('due_date', `${today}T23:59:59Z`)
      .order('due_date', { ascending: true });

    if (error) throw error;
    sendSuccess(res, tasks, 'Today\'s tasks retrieved successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// CREATE a task
router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { title, description, due_date, lead_id, assigned_to } = req.body;
    const { academyId } = req;

    if (!title || !due_date) return sendError(res, 'Title and due_date are required', 400);

    const { data, error } = await req.supabase!
      .from('tasks')
      .insert([{ 
          title, description, due_date, 
          lead_id, assigned_to, 
          academy_id: academyId 
      }])
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Task created successfully', 201);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// UPDATE a task
router.patch('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const updates = req.body;

    const { data, error } = await req.supabase!
      .from('tasks')
      .update(updates)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Task not found or access denied', 404);

    sendSuccess(res, data, 'Task updated successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// DELETE a task
router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;

    const { error } = await req.supabase!
      .from('tasks')
      .delete()
      .match({ id, academy_id: academyId });

    if (error) throw error;
    sendSuccess(res, null, 'Task deleted successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;

