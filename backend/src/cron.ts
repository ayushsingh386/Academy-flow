import cron from 'node-cron';
import { supabase } from './config/supabase';
import { triggerDemoWhatsApp, triggerCoachDemoReminder, triggerAutoFollowUp, sendAdminNotification, triggerDailyDigest } from './utils/whatsapp';
import { generateMonthlyReport } from './services/reportGenerationService';
import { generateAllCoachSlots } from './services/slotGenerationService';
import { processReminders }      from './services/demoReminderService';
import { generateSessionsForMonth } from './services/sessionGenerationService';
import { logCronRun } from './utils/cronLogger';
import { triggerPaymentReminderWhatsApp } from './utils/whatsapp';

/**
 * Cron 1: Overdue Lead Follow-up Check (Hourly)
 * Finds leads where next_follow_up_at is past and marks them missed + creates alerts
 */
export const initOverdueCheckCron = () => {
  console.log('[cron]: Overdue lead check scheduled (hourly)');

  cron.schedule('0 * * * *', async () => {
    const start = Date.now();
    try {
      console.log('[cron]: Running hourly overdue lead check...');
      const now = new Date().toISOString();

      const { data: leads, error } = await supabase
        .from('leads')
        .select('id, student_name, academy_id, next_follow_up_at')
        .lt('next_follow_up_at', now)
        .neq('follow_up_status', 'missed')
        .neq('stage', 'LOST')
        .neq('stage', 'CONVERTED');

      if (error) throw error;

      const processed = leads ? leads.length : 0;

      if (leads && leads.length > 0) {
        console.warn(`[cron ALERT]: Found ${leads.length} overdue follow-ups.`);
        
        const leadIds = leads.map(l => l.id);
        
        await supabase
          .from('leads')
          .update({ follow_up_status: 'missed' })
          .in('id', leadIds);

        const alertEntries = leads.map(lead => ({
          academy_id: lead.academy_id,
          type: 'MISSED_FOLLOWUP',
          severity: 'HIGH',
          content: `Missed follow-up for ${lead.student_name}. Was due at ${new Date(lead.next_follow_up_at!).toLocaleString()}.`,
          linked_id: lead.id
        }));

        await supabase.from('alerts').insert(alertEntries);
        console.log(`[cron]: Logged ${alertEntries.length} missed follow-up alerts.`);
      }

      await logCronRun('OVERDUE_CHECK', processed > 0 ? 'success' : 'no_work', processed, undefined, Date.now() - start);
    } catch (err: any) {
      console.error('[cron ERROR]: Overdue check failed:', err.message);
      await logCronRun('OVERDUE_CHECK', 'error', 0, err.message, Date.now() - start);
    }
  });
};

/**
 * Cron 2: Lead Responsiveness Decay (Every 4 hours)
 * 24h without contact → inactive
 * 48h without contact → cold
 */
export const initLeadResponsivenessCron = () => {
  console.log('[cron]: Lead responsiveness check scheduled (every 4 hours)');

  cron.schedule('0 */4 * * *', async () => {
    const start = Date.now();
    try {
      console.log('[cron]: Running lead responsiveness check...');

      const now = new Date();
      const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
      const fortyEightHoursAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000).toISOString();

      // Mark as 'cold' (48h+)
      await supabase
        .from('leads')
        .update({ lead_status: 'cold' })
        .neq('lead_status', 'cold')
        .neq('stage', 'LOST')
        .neq('stage', 'CONVERTED')
        .or(`last_contacted_at.lt.${fortyEightHoursAgo},and(last_contacted_at.is.null,created_at.lt.${fortyEightHoursAgo})`);

      // Mark as 'inactive' (24h-48h)
      await supabase
        .from('leads')
        .update({ lead_status: 'inactive' })
        .eq('lead_status', 'active')
        .neq('stage', 'LOST')
        .neq('stage', 'CONVERTED')
        .or(`last_contacted_at.lt.${twentyFourHoursAgo},and(last_contacted_at.is.null,created_at.lt.${twentyFourHoursAgo})`);

      console.log('[cron]: Lead responsiveness check completed.');
      await logCronRun('LEAD_RESPONSIVENESS', 'success', 0, undefined, Date.now() - start);
    } catch (err: any) {
      console.error('[cron ERROR]: Responsiveness check failed:', err.message);
      await logCronRun('LEAD_RESPONSIVENESS', 'error', 0, err.message, Date.now() - start);
    }
  });
};

/**
 * Cron 3: Demo Reminders (Every 5 minutes)
 * Sends WhatsApp to BOTH lead AND coach before demo
 * - 1 hour before: first reminder
 * - 15 minutes before: final reminder
 */
export const initDemoReminderCron = () => {
  console.log('[cron]: Demo WhatsApp reminders scheduled (every 5 mins)');

  cron.schedule('*/5 * * * *', async () => {
    const start = Date.now();
    try {
      // Window: 55min-65min from now (catches ~1 hour before)
      const oneHourStart = new Date(Date.now() + 55 * 60 * 1000).toISOString();
      const oneHourEnd = new Date(Date.now() + 65 * 60 * 1000).toISOString();

      // 1-hour reminders (haven't sent reminder yet)
      const { data: hourDemos, error: hourError } = await supabase
        .from('demos')
        .select('id, status, reminder_1h_sent')
        .eq('status', 'SCHEDULED')
        .eq('reminder_1h_sent', false)
        .gte('demo_time', oneHourStart)
        .lte('demo_time', oneHourEnd);

      if (hourError) throw hourError;

      if (hourDemos && hourDemos.length > 0) {
        console.log(`[cron]: Sending 1-hour reminders for ${hourDemos.length} demos...`);
        for (const demo of hourDemos) {
          // Send to lead
          await triggerDemoWhatsApp(demo.id, 'DEMO_REMINDER');
          // Send to coach
          await triggerCoachDemoReminder(demo.id);
          // Mark reminder sent
          await supabase.from('demos').update({ reminder_1h_sent: true }).eq('id', demo.id);
        }
      }

      // Window: 10min-20min from now (~15 minutes before)
      const fifteenMinStart = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      const fifteenMinEnd = new Date(Date.now() + 20 * 60 * 1000).toISOString();

      // Final reminders
      const { data: finalDemos, error: finalError } = await supabase
        .from('demos')
        .select('id, status, reminder_15m_sent')
        .eq('status', 'SCHEDULED')
        .eq('reminder_15m_sent', false)
        .gte('demo_time', fifteenMinStart)
        .lte('demo_time', fifteenMinEnd);

      if (finalError) throw finalError;

      if (finalDemos && finalDemos.length > 0) {
        console.log(`[cron]: Sending final reminders for ${finalDemos.length} demos...`);
        for (const demo of finalDemos) {
          await triggerDemoWhatsApp(demo.id, 'DEMO_REMINDER');
          await triggerCoachDemoReminder(demo.id);
          // Mark 15m reminder sent
          await supabase.from('demos').update({ reminder_15m_sent: true }).eq('id', demo.id);
        }
      }
      // ── Also process reminders for new demo_sessions table ──────
      await processReminders().catch(e =>
        console.error('[cron ERROR]: demoReminderService failed:', e.message)
      );

      const processed = (hourDemos?.length || 0) + (finalDemos?.length || 0);
      await logCronRun('DEMO_REMINDER', processed > 0 ? 'success' : 'no_work', processed, undefined, Date.now() - start);
    } catch (err: any) {
      console.error('[cron ERROR]: Demo reminder failed:', err.message);
      await logCronRun('DEMO_REMINDER', 'error', 0, err.message, Date.now() - start);
    }
  });
};

/**
 * Cron 4: NEW — 24hr Auto Follow-Up for Uncontacted Leads (Every 2 hours)
 * If a lead is >24hrs old and never contacted → send them a WhatsApp + alert admin
 */
export const initNewLeadFollowUpCron = () => {
  console.log('[cron]: New lead 24hr follow-up scheduled (every 2 hours)');

  cron.schedule('0 */2 * * *', async () => {
    const start = Date.now();
    try {
      console.log('[cron]: Checking for uncontacted leads >24hrs...');

      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

      const { data: leads, error } = await supabase
        .from('leads')
        .select('id, student_name, parent_name, phone, academy_id')
        .eq('stage', 'NEW') // Still in NEW = never progressed
        .is('last_contacted_at', null) // Never contacted
        .lt('created_at', twentyFourHoursAgo) // Created >24 hrs ago
        .eq('lead_status', 'active'); // Not already marked

      if (error) throw error;

      const processed = leads ? leads.length : 0;

      if (leads && leads.length > 0) {
        console.log(`[cron]: Found ${leads.length} uncontacted leads >24hrs. Sending auto follow-ups...`);

        for (const lead of leads) {
          await triggerAutoFollowUp(lead.id);

          // Mark as inactive to prevent re-sending
          await supabase
            .from('leads')
            .update({ lead_status: 'inactive' })
            .eq('id', lead.id);

          // Create task for admin
          await supabase.from('tasks').insert([{
            academy_id: lead.academy_id,
            title: `Urgent: Contact ${lead.student_name}`,
            description: `Lead ${lead.student_name} (Parent: ${lead.parent_name}) has not been contacted for 24+ hours. Auto follow-up WhatsApp sent. Please assign a coach and call.`,
            due_date: new Date().toISOString(),
            lead_id: lead.id
          }]);
        }
      }

      await logCronRun('NEW_LEAD_FOLLOWUP', processed > 0 ? 'success' : 'no_work', processed, undefined, Date.now() - start);
    } catch (err: any) {
      console.error('[cron ERROR]: New lead follow-up failed:', err.message);
      await logCronRun('NEW_LEAD_FOLLOWUP', 'error', 0, err.message, Date.now() - start);
    }
  });
};

/**
 * Cron 5: NEW — Daily Admin Digest (9 AM every day)
 * Sends WhatsApp to admin with summary of pending work
 */
export const initDailyDigestCron = () => {
  console.log('[cron]: Daily digest scheduled (9 AM)');

  // Run at 9:00 AM IST every day
  cron.schedule('30 3 * * *', async () => {  // 3:30 UTC = 9:00 IST
    const start = Date.now();
    try {
      console.log('[cron]: Sending daily admin digest...');

      // Get all academies and send digest for each
      const { data: academies, error } = await supabase
        .from('academies')
        .select('id');

      if (error) throw error;

      const processed = academies ? academies.length : 0;

      if (academies) {
        for (const academy of academies) {
          await triggerDailyDigest(academy.id);
        }
      }

      console.log('[cron]: Daily digest sent.');
      await logCronRun('DAILY_DIGEST', processed > 0 ? 'success' : 'no_work', processed, undefined, Date.now() - start);
    } catch (err: any) {
      console.error('[cron ERROR]: Daily digest failed:', err.message);
      await logCronRun('DAILY_DIGEST', 'error', 0, err.message, Date.now() - start);
    }
  });
};

/**
 * Cron 6: NEW — Scheduled Callback Reminders (Every 30 min)
 * Sends admin a WhatsApp reminder for scheduled callbacks that are due
 */
export const initCallbackReminderCron = () => {
  console.log('[cron]: Callback reminders scheduled (every 30 min)');

  cron.schedule('*/30 * * * *', async () => {
    const start = Date.now();
    try {
      const now = new Date();
      const thirtyMinLater = new Date(now.getTime() + 30 * 60 * 1000);

      // Find leads with follow-up due in the next 30 minutes
      const { data: dueCallbacks, error } = await supabase
        .from('leads')
        .select('id, student_name, parent_name, phone, academy_id, next_follow_up_at, follow_up_note')
        .neq('stage', 'LOST')
        .neq('stage', 'CONVERTED')
        .eq('follow_up_status', 'on_time')
        .gte('next_follow_up_at', now.toISOString())
        .lte('next_follow_up_at', thirtyMinLater.toISOString());

      if (error) throw error;

      const processed = dueCallbacks ? dueCallbacks.length : 0;

      if (dueCallbacks && dueCallbacks.length > 0) {
        console.log(`[cron]: ${dueCallbacks.length} callbacks due in next 30 min`);

        for (const lead of dueCallbacks) {
          const time = new Date(lead.next_follow_up_at!).toLocaleString('en-IN', {
            hour: '2-digit', minute: '2-digit', hour12: true
          });

          await sendAdminNotification(
            `⏰ *Scheduled Callback Reminder*\n\n` +
            `Call *${lead.parent_name}* (for ${lead.student_name}) NOW!\n` +
            `📞 Phone: ${lead.phone}\n` +
            `🕐 Scheduled: ${time}\n` +
            (lead.follow_up_note ? `📝 Note: ${lead.follow_up_note}\n` : '') +
            `\nPlease contact them and update the CRM.`
          );
        }
      }

      await logCronRun('CALLBACK_REMINDER', processed > 0 ? 'success' : 'no_work', processed, undefined, Date.now() - start);
    } catch (err: any) {
      console.error('[cron ERROR]: Callback reminder failed:', err.message);
      await logCronRun('CALLBACK_REMINDER', 'error', 0, err.message, Date.now() - start);
    }
  });
};

/**
 * Cron 7: Fee Due Alerts (Daily 8 AM IST = 2:30 UTC)
 * Finds payments due in the next 3 days and alerts admin
 */
export const initFeeAlertCron = () => {
  console.log('[cron]: Fee due alert scheduled (8 AM daily)');

  cron.schedule('30 2 * * *', async () => {
    const start = Date.now();
    try {
      console.log('[cron]: Checking for upcoming fee due dates...');
      const now = new Date();
      const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const today = now.toISOString().split('T')[0];

      const { data: payments, error } = await supabase
        .from('payments')
        .select('id, student_id, amount, due_date, academy_id, students(name, parent_name)')
        .eq('status', 'PENDING')
        .gte('due_date', today)
        .lte('due_date', threeDaysLater);

      if (error) throw error;

      const processed = payments ? payments.length : 0;

      if (payments && payments.length > 0) {
        console.log(`[cron]: ${payments.length} fee(s) due in next 3 days`);

        // Group by academy
        const byAcademy: Record<string, typeof payments> = {};
        payments.forEach((p: any) => {
          if (!byAcademy[p.academy_id]) byAcademy[p.academy_id] = [];
          byAcademy[p.academy_id].push(p);
        });

        for (const [academyId, feeList] of Object.entries(byAcademy)) {
          const alertEntries = feeList.map((p: any) => ({
            academy_id: academyId,
            type: 'FEE_DUE',
            severity: 'MEDIUM',
            content: `Fee of ₹${Number(p.amount).toLocaleString()} due from ${(p.students as any)?.name || 'student'} on ${new Date(p.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}.`,
            linked_id: p.id
          }));
          await supabase.from('alerts').insert(alertEntries);
        }
        console.log(`[cron]: Fee due alerts created for ${payments.length} payment(s).`);
      }

      await logCronRun('FEE_ALERT', processed > 0 ? 'success' : 'no_work', processed, undefined, Date.now() - start);
    } catch (err: any) {
      console.error('[cron ERROR]: Fee alert failed:', err.message);
      await logCronRun('FEE_ALERT', 'error', 0, err.message, Date.now() - start);
    }
  });
};

/**
 * Cron 8: Homework Pending Alerts (Mon, Wed, Fri at 7 AM IST = 1:30 UTC)
 * Flags assignments where due_date has passed and no submission recorded
 */
export const initHomeworkAlertCron = () => {
  console.log('[cron]: Homework pending alert scheduled (Mon/Wed/Fri 7 AM)');

  cron.schedule('30 1 * * 1,3,5', async () => {
    const start = Date.now();
    try {
      console.log('[cron]: Checking overdue homework assignments...');
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      const { data: overdueAssignments, error } = await supabase
        .from('assignments')
        .select('id, title, due_date, batch_id, academy_id, batches(name)')
        .eq('status', 'ACTIVE')
        .lte('due_date', yesterday)
        .is('completed_at', null);

      if (error) throw error;

      const processed = overdueAssignments ? overdueAssignments.length : 0;

      if (overdueAssignments && overdueAssignments.length > 0) {
        console.log(`[cron]: ${overdueAssignments.length} overdue assignment(s) found`);

        const alertEntries = overdueAssignments.map((a: any) => ({
          academy_id: a.academy_id,
          type: 'HOMEWORK_OVERDUE',
          severity: 'LOW',
          content: `Assignment "${a.title}" for ${(a.batches as any)?.name || 'a batch'} was due on ${new Date(a.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} and has not been marked complete.`,
          linked_id: a.id
        }));

        // Upsert to avoid duplicate alerts for same assignment
        await supabase.from('alerts').upsert(alertEntries, {
          onConflict: 'academy_id, type, linked_id',
          ignoreDuplicates: true
        });
        console.log(`[cron]: Homework overdue alerts created.`);
      }

      await logCronRun('HOMEWORK_ALERT', processed > 0 ? 'success' : 'no_work', processed, undefined, Date.now() - start);
    } catch (err: any) {
      console.error('[cron ERROR]: Homework alert failed:', err.message);
      await logCronRun('HOMEWORK_ALERT', 'error', 0, err.message, Date.now() - start);
    }
  });
};

/**
 * Cron 9: Extra Session Reminder (Every 30 minutes)
 * Sends admin notification for extra sessions starting in the next hour
 */
export const initExtraSessionReminderCron = () => {
  console.log('[cron]: Extra session reminders scheduled (every 30 min)');

  cron.schedule('*/30 * * * *', async () => {
    const start = Date.now();
    try {
      const oneHourStart = new Date(Date.now() + 50 * 60 * 1000).toISOString();
      const oneHourEnd   = new Date(Date.now() + 70 * 60 * 1000).toISOString();

      const { data: sessions, error } = await supabase
        .from('extra_sessions')
        .select('id, scheduled_at, duration_minutes, reason, academy_id, students(name), coaches(name)')
        .eq('status', 'SCHEDULED')
        .eq('reminder_sent', false)
        .gte('scheduled_at', oneHourStart)
        .lte('scheduled_at', oneHourEnd);

      if (error) throw error;

      const processed = sessions ? sessions.length : 0;

      if (sessions && sessions.length > 0) {
        console.log(`[cron]: ${sessions.length} extra session(s) starting in ~1 hour`);

        for (const s of sessions as any[]) {
          const time = new Date(s.scheduled_at).toLocaleString('en-IN', {
            hour: '2-digit', minute: '2-digit', hour12: true, day: 'numeric', month: 'short'
          });
          await sendAdminNotification(
            `📚 *Extra Session Reminder*\n\n` +
            `Student: *${s.students?.name || 'Unknown'}*\n` +
            `Coach: ${s.coaches?.name || 'TBD'}\n` +
            `Reason: ${s.reason?.replace('_', ' ')}\n` +
            `🕐 Scheduled: ${time} (${s.duration_minutes} min)\n\n` +
            `Please ensure coach and student are informed.`
          );

          // Mark reminder sent to avoid duplicate
          await supabase.from('extra_sessions').update({ reminder_sent: true }).eq('id', s.id);
        }
      }

      await logCronRun('EXTRA_SESSION_REMINDER', processed > 0 ? 'success' : 'no_work', processed, undefined, Date.now() - start);
    } catch (err: any) {
      console.error('[cron ERROR]: Extra session reminder failed:', err.message);
      await logCronRun('EXTRA_SESSION_REMINDER', 'error', 0, err.message, Date.now() - start);
    }
  });
};

/**
 * Cron 10: Monthly AI Report Generation (1st of every month at 1 AM IST)
 * Triggers batch report generation for all active students in all academies
 */
export const initMonthlyReportCron = () => {
  console.log('[cron]: Monthly AI report generation scheduled (1st of month 1 AM)');

  // Run at 1:00 AM IST on the 1st day of every month
  // 1:00 AM IST = 7:30 PM UTC (Previous day)
  cron.schedule('30 19 1 * *', async () => {
    const start = Date.now();
    try {
      const lastMonth = new Date();
      lastMonth.setMonth(lastMonth.getMonth() - 1);
      const yearMonth = lastMonth.toISOString().slice(0, 7);
      
      console.log(`[cron]: Starting automated monthly report generation for ${yearMonth}...`);

      const { data: academies, error: academyError } = await supabase.from('academies').select('id');
      
      if (academyError) throw academyError;

      let processed = 0;

      if (academies) {
        for (const academy of academies) {
          const { data: students, error: studentError } = await supabase
            .from('students')
            .select('id')
            .eq('academy_id', academy.id)
            .eq('is_active', true);

          if (studentError) throw studentError;

          if (students && students.length > 0) {
            console.log(`[cron]: Generating ${students.length} reports for academy ${academy.id}`);
            
            for (const student of students) {
              try {
                await generateMonthlyReport(student.id, academy.id, yearMonth);
                processed++;
                // Respect rate limits
                await new Promise(r => setTimeout(r, 3000));
              } catch (err: any) {
                console.error(`[cron]: Failed for student ${student.id} in ${academy.id}:`, err.message);
              }
            }
          }
        }
      }
      console.log('[cron]: Monthly report generation completed.');
      await logCronRun('MONTHLY_REPORT', processed > 0 ? 'success' : 'no_work', processed, undefined, Date.now() - start);
    } catch (err: any) {
      console.error('[cron ERROR]: Monthly report generation failed:', err.message);
      await logCronRun('MONTHLY_REPORT', 'error', 0, err.message, Date.now() - start);
    }
  });
};

/**
 * Cron 11: Coach Slot Generation (Daily at Midnight IST = 6:30 PM UTC)
 * Generates available slots for the next 14 days based on coach templates
 */
export const initSlotGenerationCron = () => {
  console.log('[cron]: Coach slot generation scheduled (daily at 18:30 UTC / 00:00 IST)');

  cron.schedule('30 18 * * *', async () => {
    const start = Date.now();
    try {
      console.log('[cron]: Running coach slot generation via slotGenerationService...');
      const result = await generateAllCoachSlots();
      console.log(
        `[cron]: Slot generation complete — ${result.totalGenerated} slots for ${result.coachCount} coaches.`
      );
      await logCronRun('SLOT_GENERATION', result.totalGenerated > 0 ? 'success' : 'no_work', result.totalGenerated, undefined, Date.now() - start);
    } catch (err: any) {
      console.error('[cron ERROR]: Slot generation failed:', err.message);
      await logCronRun('SLOT_GENERATION', 'error', 0, err.message, Date.now() - start);
    }
  });
};

/**
 * Cron 12: Speed-to-Lead Alert (Every 5 minutes)
 * Alerts the caller the moment a new lead arrives
 */
export const initSpeedToLeadCron = () => {
  console.log('[cron]: Speed-to-lead alert scheduled (every 5 min)');

  cron.schedule('*/5 * * * *', async () => {
    const start = Date.now();
    try {
      console.log('[cron]: Running speed-to-lead check...');
      
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const oneMinuteAgo = new Date(Date.now() - 1 * 60 * 1000).toISOString();

      const { data: leads, error } = await supabase
        .from('leads')
        .select('id, student_name, parent_name, phone, academy_id, stage, created_at, last_contacted_at')
        .eq('stage', 'NEW')
        .is('last_contacted_at', null)
        .gte('created_at', tenMinutesAgo)
        .lte('created_at', oneMinuteAgo);

      if (error) throw error;

      const processed = leads ? leads.length : 0;

      if (leads && leads.length > 0) {
        console.log(`[cron]: Found ${leads.length} new uncontacted lead(s) for speed-to-lead alerts.`);
        
        for (const lead of leads) {
          try {
            const message = `🔥 *New Lead Alert — Call NOW!*\n\n` +
              `Student: ${lead.student_name}\n` +
              `Parent: ${lead.parent_name}\n` +
              `📞 ${lead.phone}\n` +
              `⏱ Just arrived — call within 15 minutes for best conversion.\n\n` +
              `Open CRM: https://academyflows.vercel.app/leads`;

            await sendAdminNotification(message);

            const { error: logError } = await supabase
              .from('lead_activity_log')
              .insert([{
                event_type: 'SPEED_TO_LEAD_ALERT',
                description: 'Auto speed-to-lead WhatsApp sent to admin',
                lead_id: lead.id,
                academy_id: lead.academy_id
              }]);

            if (logError) throw logError;
          } catch (err: unknown) {
            const errMsg = err instanceof Error ? err.message : String(err);
            console.error(`[cron ERROR]: Speed-to-lead alert failed for lead ${lead.id}:`, errMsg);
          }
        }
      }

      await logCronRun('SPEED_TO_LEAD', processed > 0 ? 'success' : 'no_work', processed, undefined, Date.now() - start);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error('[cron ERROR]: Speed-to-lead check failed:', errMsg);
      await logCronRun('SPEED_TO_LEAD', 'error', 0, errMsg, Date.now() - start);
    }
  });
};

/**
 * Cron 13: Monthly Session Generation (Runs on the 25th of every month at 2 AM UTC / 7:30 AM IST)
 * Automatically pre-generates PENDING attendance sessions for all active batches for the next month
 */
export const initMonthlySessionGenerationCron = () => {
  console.log('[cron]: Monthly batch sessions auto-generation scheduled (25th of month 2 AM UTC / 7:30 AM IST)');

  cron.schedule('0 2 25 * *', async () => {
    const start = Date.now();
    try {
      const now = new Date();
      // Calculate next month (handling year boundary automatically)
      const nextMonthDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      const targetYearMonth = `${nextMonthDate.getFullYear()}-${String(nextMonthDate.getMonth() + 1).padStart(2, '0')}`;

      console.log(`[cron]: Running automatic monthly session generation for ${targetYearMonth}...`);
      
      const stats = await generateSessionsForMonth(targetYearMonth);
      
      console.log(`[cron]: Session generation complete — created ${stats.sessionsCreated} sessions for ${stats.batchesProcessed} batches.`);
      await logCronRun('MONTHLY_SESSIONS_GEN', stats.sessionsCreated > 0 ? 'success' : 'no_work', stats.sessionsCreated, undefined, Date.now() - start);
    } catch (err: any) {
      console.error('[cron ERROR]: Monthly session generation failed:', err.message);
      await logCronRun('MONTHLY_SESSIONS_GEN', 'error', 0, err.message, Date.now() - start);
    }
  });
};
