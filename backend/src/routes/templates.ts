import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

// GET all templates for an academy
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data: templates, error } = await req.supabase!
      .from('message_templates')
      .select('*')
      .eq('academy_id', academyId);

    if (error) throw error;
    sendSuccess(res, templates, 'Message templates retrieved successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// UPSERT a template (Single template type update)
router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { type, message_body } = req.body;

    if (!type || !message_body) return sendError(res, 'Type and message_body are required', 400);

    const { data, error } = await req.supabase!
      .from('message_templates')
      .upsert({
         academy_id: academyId,
         type, 
         message_body,
         updated_at: new Date().toISOString()
      }, { onConflict: 'academy_id, type' })
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Template saved successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;

