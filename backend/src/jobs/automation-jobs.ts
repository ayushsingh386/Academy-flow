import cron from 'node-cron';
import { supabase } from '../config/supabase';
import { AutomationService } from '../services/automation-service';
import { WhatsAppService } from '../services/WhatsAppService';

const automationService = new AutomationService(supabase);

/**
 * Check for leads with no response for 24 hours
 * Runs every hour
 */
export const setupAutomationJobs = () => {
  // 1. Hourly check for Rule 2: no_response_24h
  cron.schedule('0 * * * *', async () => {
    console.log('[Job] Running Hourly No-Response Check...');
    
    try {
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      
      // Find leads that haven't been contacted in 24h and are still in 'new' stage
      const { data: inactiveLeads, error } = await supabase
        .from('leads')
        .select('id, academy_id')
        .eq('stage', 'new')
        .lt('last_interaction_at', twentyFourHoursAgo);

      if (error) throw error;
      if (!inactiveLeads) return;

      for (const lead of inactiveLeads) {
        await automationService.trigger(lead.academy_id, 'no_response_24h', lead.id, {
          description: 'Auto-triggered: No response for 24 hours'
        });
        
        // Update last interaction to avoid double triggering in next run
        await supabase
          .from('leads')
          .update({ last_interaction_at: new Date().toISOString() })
          .eq('id', lead.id);
      }
    } catch (err: any) {
      console.error(`[Job Error] No-Response Check failed: ${err.message}`);
    }
  });

  // 2. Delayed Actions Processor (Optional - for Rule-based delays)
  // For now, we can just run it every minute to check a hypothetical 'delayed_actions' table
  // or use the 'metadata' field in leads.
  cron.schedule('* * * * *', async () => {
    // Process scheduled reminders etc.
  });

  // 3. WhatsApp Queue Processor
  cron.schedule('*/5 * * * *', async () => {
    console.log('[Job] Processing WhatsApp Delivery Queue...');
    try {
      await WhatsAppService.processQueue();
    } catch (err: any) {
      console.error(`[Job Error] WhatsApp Queue processing failed: ${err.message}`);
    }
  });

  // 4. Daily Payment Reminders (Runs at 9 AM)
  cron.schedule('0 9 * * *', async () => {
    console.log('[Job] Running Daily Payment Reminders...');
    // Logic to find leads/students with due payments and trigger 'payment_due'
  });

  console.log('[Automation Jobs] Scheduled successfully');
};
