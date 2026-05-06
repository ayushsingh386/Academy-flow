import { Router, Response } from 'express';
import { AuthRequest, requireAuth, requireRole } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';
import { sendWhatsAppMessage } from '../utils/whatsapp';

const router = Router();

// ─── GET communication logs ────────────────────────────────────────────────
router.get('/logs', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('communication_logs')
      .select('*')
      .eq('academy_id', academyId)
      .order('sent_at', { ascending: false })
      .limit(100);

    if (error) throw error;
    sendSuccess(res, data, 'Communication logs retrieved');
  } catch (err: unknown) {
    sendError(res, err instanceof Error ? err.message : 'Failed to fetch logs', 500);
  }
});

// ─── POST broadcast message ────────────────────────────────────────────────
router.post('/broadcast', requireAuth, requireRole(['Owner', 'Admin']), async (req: AuthRequest, res: Response) => {
  const { channel, recipient_group, message_body, retry_phones, batch_id } = req.body;
  const academyId = req.academyId;

  if (!channel || (!recipient_group && !retry_phones) || !message_body) {
    return sendError(res, 'Channel, recipient group (or retry phones), and message body are required', 400);
  }

  // Security: Check if WhatsApp is enabled for this academy
  const { data: academy } = await req.supabase!
    .from('academies')
    .select('whatsapp_enabled')
    .eq('id', academyId)
    .single();

  if (channel === 'whatsapp' && !academy?.whatsapp_enabled) {
    return sendError(res, 'WhatsApp messaging is not enabled for your academy. Please contact support.', 403);
  }

  try {
    let phones: string[] = [];

    if (retry_phones && Array.isArray(retry_phones)) {
      phones = retry_phones;
    } else {
      // Resolve recipients based on group
      if (recipient_group === 'batch') {
        if (!batch_id) return sendError(res, 'Batch ID is required for batch broadcast', 400);
        const { data: students } = await req.supabase!
          .from('students')
          .select('phone')
          .eq('academy_id', academyId)
          .eq('batch_id', batch_id)
          .eq('status', 'ACTIVE')
          .not('phone', 'is', null);
        phones = students?.map((s: any) => s.phone) || [];
      } else if (recipient_group === 'overdue_payments') {
        const { data: students } = await req.supabase!
          .from('students')
          .select('phone')
          .eq('academy_id', academyId)
          .gt('balance_amount', 0)
          .not('phone', 'is', null);
        phones = students?.map((s: any) => s.phone) || [];
      } else if (recipient_group === 'unconverted_leads') {
        const { data: leads } = await req.supabase!
          .from('leads')
          .select('phone')
          .eq('academy_id', academyId)
          .eq('status', 'NEW')
          .not('phone', 'is', null);
        phones = leads?.map((l: any) => l.phone) || [];
      } else if (recipient_group === 'all_students') {
        const { data: students } = await req.supabase!
          .from('students')
          .select('phone')
          .eq('academy_id', academyId)
          .not('phone', 'is', null);
        phones = students?.map((s: any) => s.phone) || [];
      } else {
        return sendError(res, 'Invalid recipient group', 400);
      }
    }

    const recipientCount = phones.length;

    if (recipientCount === 0) {
      return sendSuccess(res, { recipientCount: 0, successCount: 0 }, 'No recipients found');
    }

    // Process messaging
    let successCount = 0;
    let failureCount = 0;
    const failedPhones: string[] = [];

    if (channel === 'whatsapp') {
      for (let i = 0; i < phones.length; i++) {
        const result = await sendWhatsAppMessage(phones[i], message_body.trim());
        if (result.success) successCount++;
        else {
          failureCount++;
          failedPhones.push(phones[i]);
        }
        // Small delay to prevent rate limiting
        if (i < phones.length - 1) await new Promise(r => setTimeout(r, 300));
      }
    } else {
      console.log(`[${channel.toUpperCase()} BROADCAST] ${phones.length} recipients queued`);
      successCount = phones.length;
    }

    // ── Log the broadcast ─────────────────────────────────────────────────
    await req.supabase!.from('communication_logs').insert([{
      academy_id: academyId,
      channel,
      recipient_group: retry_phones ? 'RETRY' : recipient_group,
      message_body: message_body.trim(),
      recipient_count: recipientCount,
      success_count: successCount,
      failure_count: failureCount,
      sent_by: req.user?.id || null,
      sent_at: new Date().toISOString(),
    }]);

    sendSuccess(res, {
      recipientCount,
      successCount,
      failureCount,
      failedPhones: failedPhones.length > 0 ? failedPhones : undefined,
      channel,
      recipient_group,
    }, `Broadcast sent to ${successCount}/${recipientCount} recipients`);
  } catch (err: unknown) {
    console.error('[Broadcast Error]', err);
    sendError(res, err instanceof Error ? err.message : 'Broadcast failed', 500);
  }
});

export default router;

