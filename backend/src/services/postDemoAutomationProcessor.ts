import cron from 'node-cron';
import { supabase } from '../config/supabase';
import { sendWhatsAppMessage } from '../utils/whatsapp';

// -- TASK HANDLERS ----------------------------------------------
// Each handler receives (task, demo) and returns { sent?: boolean, skipped?: boolean, reason?: string }

type Demo = {
  id: string;
  lead_id: string;
  student_name: string;
  student_current_level: string;
  parent_name: string;
  parent_phone: string;
  coach_id: string;
};

type TaskResult = { sent?: boolean; skipped?: boolean; reason?: string };

const handlers: Record<string, (task: any, demo: Demo) => Promise<TaskResult>> = {

  async send_enrollment_cta(_task: any, demo: Demo): Promise<TaskResult> {
    if (!demo?.parent_phone) return { skipped: true, reason: 'No parent phone' };
    const msg =
      `🎉 *${demo.student_name} is ready to begin their chess journey!*\n\n` +
      `Our coach was impressed with ${demo.student_name}'s focus and enthusiasm.\n\n` +
      `✅ Complete enrollment in 2 minutes:\n` +
      `👉 https://app.academyflow.com/enroll/${demo.lead_id}\n\n` +
      `Spots in this batch are limited. Secure yours today!`;
    const result = await sendWhatsAppMessage(demo.parent_phone, msg);
    if (!result.success) {
      console.error(`[PostDemo] WhatsApp failed for ${demo.parent_phone}: ${result.error}`);
      return { skipped: true, reason: `WhatsApp delivery failed: ${result.error}` };
    }
    return { sent: true };
  },

  async send_batch_recommendation(_task: any, demo: Demo): Promise<TaskResult> {
    if (!demo?.parent_phone) return { skipped: true, reason: 'No parent phone' };
    const { data: feedback } = await supabase
      .from('demo_feedback').select('coach_recommended_batch_id, coach_notes')
      .eq('demo_id', demo.id).single();

    if (!feedback?.coach_recommended_batch_id) return { skipped: true, reason: 'Coach has not submitted recommendation yet' };

    const { data: batch } = await supabase
      .from('batches').select('name, schedule').eq('id', feedback.coach_recommended_batch_id).single();

    if (!batch) return { skipped: true, reason: 'Recommended batch not found' };

    const msg =
      `📋 *Recommended Batch for ${demo.student_name}*\n\n` +
      `Batch: ${batch.name}\n` +
      `Schedule: ${batch.schedule || 'Contact us for timings'}\n\n` +
      `Coach's note: "${feedback.coach_notes || 'Great potential — this batch is the perfect fit.'}"\n\n` +
      `Enroll: https://app.academyflow.com/enroll/${demo.lead_id}`;
    const result = await sendWhatsAppMessage(demo.parent_phone, msg);
    if (!result.success) {
      console.error(`[PostDemo] WhatsApp failed for ${demo.parent_phone}: ${result.error}`);
      return { skipped: true, reason: `WhatsApp delivery failed: ${result.error}` };
    }
    return { sent: true };
  },

  async send_follow_up_whatsapp(_task: any, demo: Demo): Promise<TaskResult> {
    if (!demo?.parent_phone) return { skipped: true, reason: 'No parent phone' };
    const msg =
      `Hello ${demo.parent_name || 'Parent'}! 👋\n\n` +
      `We hope ${demo.student_name} enjoyed the chess demo!\n\n` +
      `We'd love to have them join us. Reply to learn about:\n` +
      `📅 Flexible batch timings\n💰 Fee structure\n🎯 Personalised curriculum\n\n` +
      `Our team responds within 2 hours!`;
    const result = await sendWhatsAppMessage(demo.parent_phone, msg);
    if (!result.success) {
      console.error(`[PostDemo] WhatsApp failed for ${demo.parent_phone}: ${result.error}`);
      return { skipped: true, reason: `WhatsApp delivery failed: ${result.error}` };
    }
    return { sent: true };
  },

  async send_payment_link(_task: any, demo: Demo): Promise<TaskResult> {
    if (!demo?.parent_phone) return { skipped: true, reason: 'No parent phone' };
    const msg =
      `💳 *Complete ${demo.student_name}'s Enrollment*\n\n` +
      `Accepted: UPI · Cards · Net Banking · EMI\n\n` +
      `🔗 Pay here: https://app.academyflow.com/pay/${demo.lead_id}\n\n` +
      `⏰ Enroll within 48 hours for 10% off first month!`;
    const result = await sendWhatsAppMessage(demo.parent_phone, msg);
    if (!result.success) {
      console.error(`[PostDemo] WhatsApp failed for ${demo.parent_phone}: ${result.error}`);
      return { skipped: true, reason: `WhatsApp delivery failed: ${result.error}` };
    }
    return { sent: true };
  },

  async send_curriculum_recommendation(_task: any, demo: Demo): Promise<TaskResult> {
    if (!demo?.parent_phone) return { skipped: true, reason: 'No parent phone' };
    const levelMap: Record<string, string> = {
      complete_beginner: 'our beginner program — learning moves, basic tactics, and fun games',
      beginner: 'tactical puzzles, opening principles, and junior tournaments',
      intermediate: 'advanced tactics, opening theory, and competitive preparation',
      advanced: 'deep strategy, endgame mastery, and tournament coaching',
    };
    const curriculum = levelMap[demo.student_current_level] || levelMap.beginner;
    const msg =
      `♟️ *${demo.student_name}'s Personalised Learning Path*\n\n` +
      `Based on the demo assessment, we recommend ${curriculum}.\n\n` +
      `Progress is tracked monthly with AI-powered reports sent directly to you! 📈\n\n` +
      `Start today: https://app.academyflow.com/enroll/${demo.lead_id}`;
    const result = await sendWhatsAppMessage(demo.parent_phone, msg);
    if (!result.success) {
      console.error(`[PostDemo] WhatsApp failed for ${demo.parent_phone}: ${result.error}`);
      return { skipped: true, reason: `WhatsApp delivery failed: ${result.error}` };
    }
    return { sent: true };
  },

  async create_student_profile(_task: any, demo: Demo): Promise<TaskResult> {
    // Placeholder — integrate with your existing student creation logic
    console.log(`[PostDemo] create_student_profile for demo ${demo.id} — integrate with student creation service`);
    return { skipped: true, reason: 'Manual integration required — see comment in handler' };
  },
};

// -- QUEUE PROCESSOR --------------------------------------------

export async function processQueue() {
  const { data: tasks, error } = await supabase
    .from('post_demo_automation_queue')
    .select('*, demo:demo_sessions(id, lead_id, student_name, student_current_level, parent_name, parent_phone, coach_id)')
    .eq('status', 'pending')
    .lte('scheduled_for', new Date().toISOString())
    .lt('retry_count', 3)
    .order('scheduled_for')
    .limit(25);

  if (error) { 
    console.error('[PostDemoQueue] Fetch error:', error.message); 
    return; 
  }
  if (!tasks || tasks.length === 0) return;

  for (const task of tasks) {
    // Mark as processing (prevents double-processing by concurrent cron runs)
    await supabase
      .from('post_demo_automation_queue')
      .update({ status: 'processing' })
      .eq('id', task.id);

    try {
      const handler = handlers[task.automation_type];
      if (!handler) {
        await supabase.from('post_demo_automation_queue')
          .update({ status: 'skipped', error_message: `Unknown type: ${task.automation_type}`, executed_at: new Date().toISOString() })
          .eq('id', task.id);
        continue;
      }

      const result = await handler(task, task.demo as Demo);

      await supabase.from('post_demo_automation_queue')
        .update({
          status: result.skipped ? 'skipped' : 'completed',
          executed_at: new Date().toISOString(),
          error_message: result.reason || null,
        })
        .eq('id', task.id);

    } catch (err: any) {
      const isLastRetry = (task.retry_count || 0) >= 2;
      await supabase.from('post_demo_automation_queue')
        .update({
          status: isLastRetry ? 'failed' : 'pending',
          error_message: err.message,
          retry_count: (task.retry_count || 0) + 1,
          scheduled_for: new Date(Date.now() + 30 * 60000).toISOString(), // retry in 30 min
        })
        .eq('id', task.id);
    }
  }
}

export function startAutomationProcessor() {
  cron.schedule('*/5 * * * *', async () => {
    try { await processQueue(); }
    catch (err: any) { console.error('[PostDemoQueue] Unexpected error:', err.message); }
  });
  console.log('[PostDemoQueue] Automation processor started (every 5 minutes)');
}
