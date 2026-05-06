import { Router, Response } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { WhatsAppService } from '../services/WhatsAppService';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

/**
 * POST /api/messages/send
 * Send a manual direct message to a lead or student
 */
router.post('/send', requireAuth, async (req: AuthRequest, res: Response) => {
  const { to, content, leadId, studentId } = req.body;
  const { academyId } = req;

  if (!to || !content) {
    return sendError(res, 'Phone number and content are required', 400);
  }

  try {
    const result = await WhatsAppService.sendDirect(academyId!, to, content, leadId);
    
    if (!result.success) {
      return sendError(res, result.error || 'Failed to send message', 400);
    }
    
    sendSuccess(res, result, 'Message sent successfully');
  } catch (err: any) {
    console.error('[Messages Route] Error sending message:', err);
    sendError(res, err.message, 500);
  }
});

/**
 * GET /api/messages/logs
 * Retrieve communication history for the academy
 */
router.get('/logs', requireAuth, async (req: AuthRequest, res: Response) => {
  const { academyId } = req;
  const { limit = 50, offset = 0 } = req.query;

  try {
    const { data, error } = await req.supabase!
      .from('whatsapp_logs')
      .select('*')
      .eq('academy_id', academyId)
      .order('created_at', { ascending: false })
      .range(Number(offset), Number(offset) + Number(limit) - 1);

    if (error) throw error;
    
    sendSuccess(res, data, 'Message logs retrieved');
  } catch (err: any) {
    console.error('[Messages Route] Error fetching logs:', err);
    sendError(res, err.message, 500);
  }
});

/**
 * POST /api/messages/template
 * Create or update a WhatsApp message template for automation
 */
router.post('/template', requireAuth, async (req: AuthRequest, res: Response) => {
  const { triggerEvent, messageBody, languageCode, metaTemplateName, isActive } = req.body;
  const { academyId } = req;

  if (!triggerEvent || !messageBody) {
    return sendError(res, 'Trigger event and message body are required', 400);
  }

  try {
    const { data, error } = await req.supabase!
      .from('whatsapp_templates')
      .upsert({
        academy_id: academyId,
        trigger_event: triggerEvent,
        message_body: messageBody,
        language_code: languageCode || 'en',
        meta_template_name: metaTemplateName,
        is_active: isActive !== undefined ? isActive : true,
        updated_at: new Date().toISOString()
      }, { onConflict: 'academy_id,trigger_event' })
      .select()
      .single();

    if (error) throw error;
    
    sendSuccess(res, data, 'Template saved successfully');
  } catch (err: any) {
    console.error('[Messages Route] Error saving template:', err);
    sendError(res, err.message, 500);
  }
});

export default router;
