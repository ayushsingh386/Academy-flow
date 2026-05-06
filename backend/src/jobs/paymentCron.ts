import cron from 'node-cron';
import { supabase } from '../config/supabase';
import { triggerPaymentReminderWhatsApp } from '../utils/whatsapp';

/**
 * Daily Payment Reminder Job
 * Runs every day at 10:00 AM
 * 1. Finds payments due in 3 days
 * 2. Finds payments that are overdue
 */
export const initPaymentCron = () => {
  // schedule: '0 10 * * *' (10:00 AM every day)
  // For testing/demo purposes, we can use a more frequent interval if needed
  cron.schedule('0 10 * * *', async () => {
    console.log('[Cron] Running Daily Payment Reminders...');
    
    try {
      const today = new Date();
      const threeDaysFromNow = new Date();
      threeDaysFromNow.setDate(today.getDate() + 3);

      const todayStr = today.toISOString().split('T')[0];
      const threeDaysStr = threeDaysFromNow.toISOString().split('T')[0];

      // 1. Fetch payments due in 3 days or already overdue (PENDING status)
      const { data: payments, error } = await supabase
        .from('payments')
        .select('id, status, due_date')
        .eq('status', 'PENDING')
        .or(`due_date.eq.${threeDaysStr},due_date.lt.${todayStr}`);

      if (error) throw error;

      if (payments && payments.length > 0) {
        console.log(`[Cron] Found ${payments.length} payments requiring reminders.`);
        
        for (const payment of payments) {
          // Trigger WhatsApp (Async)
          triggerPaymentReminderWhatsApp(payment.id).catch(err => {
            console.error(`[Cron Error] Failed to send reminder for payment ${payment.id}:`, err.message);
          });
        }
      } else {
        console.log('[Cron] No payments requiring reminders today.');
      }
    } catch (err: any) {
      console.error('[Cron Critical Error]', err.message);
    }
  });

  console.log('[Cron] Payment Reminder Job Initialized (10:00 AM Daily)');
};
