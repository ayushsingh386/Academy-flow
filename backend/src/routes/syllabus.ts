import { Router, Response } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

// GET all syllabus topics (Tenant isolated)
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    if (!academyId) return sendError(res, "Academy context is missing", 400);

    const { data, error } = await req.supabase!
      .from('syllabus_topics')
      .select('*')
      .eq('academy_id', academyId)
      .order('created_at', { ascending: true }); // By default sort by creation

    if (error) throw error;
    sendSuccess(res, data, 'Syllabus topics retrieved successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// CREATE syllabus topic
router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { level, title, description } = req.body;
    const { academyId } = req;

    if (!level || !title) return sendError(res, 'Level and Title are required', 400);

    const { data, error } = await req.supabase!
      .from('syllabus_topics')
      .insert([{
        academy_id: academyId,
        level,
        title,
        description: description || ''
      }])
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Syllabus topic created successfully', 201);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// CREATE bulk syllabus topics
router.post('/bulk', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { topics } = req.body;
    const { academyId } = req;

    if (!topics || !Array.isArray(topics)) {
      return sendError(res, 'Topics array is required', 400);
    }

    const mappedTopics = topics.map((t: any) => ({
      academy_id: academyId,
      level: t.level,
      title: t.title,
      description: t.description || ''
    }));

    const { data, error } = await req.supabase!
      .from('syllabus_topics')
      .insert(mappedTopics)
      .select();

    if (error) throw error;
    sendSuccess(res, data, `${data?.length || 0} topics created successfully`, 201);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// UPDATE syllabus topic
router.put('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const updates = req.body;

    const { data, error } = await req.supabase!
      .from('syllabus_topics')
      .update(updates)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Syllabus topic not found', 404);

    sendSuccess(res, data, 'Syllabus topic updated successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// DELETE syllabus topic
router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;

    const { error } = await req.supabase!
      .from('syllabus_topics')
      .delete()
      .match({ id, academy_id: academyId });

    if (error) throw error;
    sendSuccess(res, null, 'Syllabus topic deleted successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;

