import { supabase } from '../config/supabase';
import { sendWhatsAppMessage as sendRawMessage, sendWhatsAppTemplate as sendRawTemplate } from '../utils/whatsapp';

export interface WhatsAppMessageOptions {
  academyId: string;
  to: string;
  leadId?: string;
  studentId?: string;
  variables?: Record<string, any>;
  triggerEvent?: string;
  messageType: 'DIRECT' | 'TEMPLATE';
  content?: string;
}

export class WhatsAppService {
  /**
   * Send a message based on a trigger event and academy template
   */
  static async sendByTrigger(options: WhatsAppMessageOptions) {
    const { academyId, triggerEvent, variables, to, leadId, studentId } = options;

    try {
      // 1. Fetch template
      const { data: template, error: tplError } = await supabase
        .from('whatsapp_templates')
        .select('*')
        .eq('academy_id', academyId)
        .eq('trigger_event', triggerEvent)
        .eq('is_active', true)
        .single();

      if (tplError || !template) {
        console.log(`[WhatsAppService] No active template found for event: ${triggerEvent} in academy: ${academyId}`);
        return { success: false, error: 'Template not found' };
      }

      // 2. Format content or prepare template components
      let finalContent = template.message_body;
      if (variables) {
        Object.entries(variables).forEach(([key, value]) => {
          const placeholder = new RegExp(`{{${key}}}`, 'g');
          finalContent = finalContent.replace(placeholder, String(value));
        });
      }

      // 3. Send message
      let result;
      if (template.meta_template_name) {
        // Meta Template sending (Required for outside 24h window)
        // Note: For simplicity, we assume variables map to positional parameters {{1}}, {{2}}...
        // A more advanced implementation would map keys to positional indices
        const components = variables ? this.mapVariablesToComponents(variables) : [];
        result = await sendRawTemplate(to, template.meta_template_name, template.language_code || 'en', components);
      } else {
        // Direct text message
        result = await sendRawMessage(to, finalContent);
      }

      // 4. Log the result
      await this.logMessage({
        academyId,
        leadId,
        studentId,
        recipientPhone: to,
        messageType: template.meta_template_name ? 'TEMPLATE' : 'DIRECT',
        content: finalContent,
        status: result.success ? 'sent' : 'failed',
        metaMessageId: result.messageId,
        errorMessage: result.error
      });

      // 5. Enqueue for retry if failed
      if (!result.success) {
        await this.enqueueRetry(options, result.error);
      }

      return result;
    } catch (err: any) {
      console.error('[WhatsAppService Error]', err.message);
      return { success: false, error: err.message };
    }
  }

  /**
   * Send a direct message manually (Staff to User)
   */
  static async sendDirect(academyId: string, to: string, content: string, leadId?: string) {
    const result = await sendRawMessage(to, content);
    
    await this.logMessage({
      academyId,
      leadId,
      recipientPhone: to,
      messageType: 'DIRECT',
      content,
      status: result.success ? 'sent' : 'failed',
      metaMessageId: result.messageId,
      errorMessage: result.error
    });

    return result;
  }

  /**
   * Helper: Log to database
   */
  private static async logMessage(log: any) {
    try {
      await supabase.from('whatsapp_logs').insert([{
        academy_id: log.academyId,
        lead_id: log.leadId,
        student_id: log.studentId,
        recipient_phone: log.recipientPhone,
        message_type: log.messageType,
        content: log.content,
        status: log.status,
        meta_message_id: log.metaMessageId,
        error_message: log.errorMessage
      }]);
    } catch (err) {
      console.error('[WhatsAppService Log Failure]', err);
    }
  }

  /**
   * Helper: Enqueue for retry
   */
  private static async enqueueRetry(options: WhatsAppMessageOptions, error?: string) {
    try {
      await supabase.from('whatsapp_queue').insert([{
        academy_id: options.academyId,
        lead_id: options.leadId,
        student_id: options.studentId,
        recipient_phone: options.to,
        message_type: options.messageType,
        variables: options.variables,
        status: 'pending',
        last_error: error,
        scheduled_at: new Date(Date.now() + 15 * 60 * 1000).toISOString() // Retry in 15 mins
      }]);
    } catch (err) {
      console.error('[WhatsAppService Queue Failure]', err);
    }
  }

  /**
   * Simple mapping of named variables to Meta's positional parameters
   * Note: This is a placeholder. Production systems need a way to define variable order.
   */
  private static mapVariablesToComponents(variables: Record<string, any>) {
    const parameters = Object.values(variables).map(val => ({
      type: 'text',
      text: String(val)
    }));

    return [
      {
        type: 'body',
        parameters
      }
    ];
  }

  /**
   * Worker: Process the queue (called by cron)
   */
  static async processQueue() {
    const { data: items, error } = await supabase
      .from('whatsapp_queue')
      .select('*')
      .eq('status', 'pending')
      .lte('scheduled_at', new Date().toISOString())
      .limit(10);

    if (error || !items) return;

    for (const item of items) {
      // Mark as processing
      await supabase.from('whatsapp_queue').update({ status: 'processing' }).eq('id', item.id);

      const result = await this.sendByTrigger({
        academyId: item.academy_id,
        to: item.recipient_phone,
        leadId: item.lead_id,
        studentId: item.student_id,
        variables: item.variables,
        triggerEvent: item.message_type === 'TEMPLATE' ? 'RETRY_TEMPLATE' : 'RETRY_DIRECT',
        messageType: item.message_type as any
      });

      if (result.success) {
        await supabase.from('whatsapp_queue').update({ status: 'completed' }).eq('id', item.id);
      } else {
        const newRetryCount = (item.retry_count || 0) + 1;
        if (newRetryCount >= (item.max_retries || 3)) {
          await supabase.from('whatsapp_queue').update({ 
            status: 'failed', 
            retry_count: newRetryCount,
            last_error: result.error 
          }).eq('id', item.id);
        } else {
          await supabase.from('whatsapp_queue').update({ 
            status: 'pending', 
            retry_count: newRetryCount,
            last_error: result.error,
            scheduled_at: new Date(Date.now() + Math.pow(2, newRetryCount) * 15 * 60 * 1000).toISOString() // Exponential backoff
          }).eq('id', item.id);
        }
      }
    }
  }
}
