import cron from 'node-cron';
import { supabase } from '../config/supabase';
import { swipeService } from '../services/swipe';
import { triggerPaymentReminderWhatsApp } from '../utils/whatsapp';

/**
 * Calculates the difference in days between two dates
 */
const diffDays = (date1: string, date2: string) => {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  const diffTime = d1.getTime() - d2.getTime();
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
};

export const initFeeRemindersCron = () => {
  console.log('[cron]: Fee Reminders scheduled (daily at 9 AM IST)');

  // Run daily at 9:00 AM IST (3:30 AM UTC)
  cron.schedule('30 3 * * *', async () => {
    try {
      console.log('[cron]: Running automated fee reminders...');

      // Fetch all pending payments
      const { data: payments, error } = await supabase
        .from('payments')
        .select(`
          id, 
          amount, 
          due_date, 
          status, 
          swipe_invoice_id, 
          notes,
          academy_id,
          students (
            id,
            name,
            parent_name,
            phone,
            email
          )
        `)
        .eq('status', 'PENDING');

      if (error) throw error;
      if (!payments || payments.length === 0) return;

      const todayStr = new Date().toISOString().split('T')[0];
      const academyCache = new Map<string, any>();

      for (const payment of payments) {
        const student = Array.isArray(payment.students) ? payment.students[0] : payment.students;
        if (!student) continue;

        const academyId = payment.academy_id;
        if (!academyId) continue;

        let academy = academyCache.get(academyId);
        if (!academy) {
          const { data: acd } = await supabase
            .from('academies')
            .select('notification_prefs, academy_name')
            .eq('id', academyId)
            .single();
          
          academy = acd || { notification_prefs: {} };
          academyCache.set(academyId, academy);
        }

        // Only send if WhatsApp notifications are enabled for this academy
        if (!academy.notification_prefs?.whatsapp) {
          continue;
        }

        const daysDiff = diffDays(payment.due_date, todayStr);
        let reminderType: string | null = null;

        if (daysDiff === 7) reminderType = 'T-7';
        else if (daysDiff === 1) reminderType = 'T-1';
        else if (daysDiff === 0) reminderType = 'T-0';
        else if (daysDiff === -3) reminderType = 'T+3';

        if (!reminderType) continue; // Not a reminder day

        // Check idempotency
        const { data: logExists } = await supabase
          .from('payment_reminders_log')
          .select('id')
          .eq('payment_id', payment.id)
          .eq('reminder_type', reminderType)
          .single();

        if (logExists) continue; // Already sent

        // Ensure Swipe invoice exists
        let swipeInvoiceId = payment.swipe_invoice_id;
        if (!swipeInvoiceId) {
          const invoiceRes = await swipeService.createInvoice({
            document_type: "invoice",
            document_date: new Date().toLocaleDateString('en-GB').replace(/\//g, '-'),
            due_date: new Date(payment.due_date).toLocaleDateString('en-GB').replace(/\//g, '-'),
            customer: {
              id: student.id,
              name: student.parent_name || student.name,
              phone: student.phone,
              email: student.email
            },
            items: [{
              id: 'fee_academy',
              name: 'Academy Fee',
              item_type: 'service',
              quantity: 1,
              unit_price: payment.amount,
              tax_rate: 0,
              price_with_tax: payment.amount,
              net_amount: payment.amount,
              total_amount: payment.amount
            }],
            notes: payment.notes || 'Chess Sessions Fee'
          });

          if (invoiceRes && invoiceRes.data && invoiceRes.data.id) {
            swipeInvoiceId = invoiceRes.data.id;
            await supabase
              .from('payments')
              .update({ swipe_invoice_id: swipeInvoiceId })
              .eq('id', payment.id);
          }
        }

        // Send Notification using Swipe built-in or our fallback
        console.log(`[cron]: Sending ${reminderType} reminder for Payment ${payment.id}`);
        await triggerPaymentReminderWhatsApp(payment.id);

        // Log the reminder
        await supabase
          .from('payment_reminders_log')
          .insert({
            payment_id: payment.id,
            reminder_type: reminderType,
            status: 'SENT'
          });
      }
    } catch (err: any) {
      console.error('[cron ERROR]: Fee reminders failed:', err.message);
    }
  });
};
