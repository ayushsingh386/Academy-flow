import cron from 'node-cron';
import { createClient } from '@supabase/supabase-js';
import { Resend } from 'resend';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
const resend = new Resend(process.env.RESEND_API_KEY);

const TRIAL_TOUCHPOINTS = [
  {
    day: 1,
    subject: "🏰 Your AcademyFlow trial has started — here's how to get the most from it",
    template: 'trial_day1',
    message: 'Welcome! Start by adding your first student and creating a batch. It takes 5 minutes.'
  },
  {
    day: 3,
    subject: '♟️ Day 3 tip: Connect Lichess to unlock chess intelligence',
    template: 'trial_day3',
    message: 'Link your students\' Lichess accounts to get automatic game analysis and weakness detection.'
  },
  {
    day: 5,
    subject: '📊 Day 5: See how your academy looks to parents',
    template: 'trial_day5',
    message: 'Your parents can now see attendance and fees in their portal. Share the link with one parent today.'
  },
  {
    day: 7,
    subject: '⏰ Your trial ends in 7 days — upgrade to keep your data',
    template: 'trial_day7',
    message: 'Don\'t lose your students, attendance records, and payment history. Upgrade to continue.'
  },
];

export async function processTrialNurture() {
  const now = new Date();
  
  // Find academies in trial status
  const { data: trialAcademies } = await supabaseAdmin
    .from('academies')
    .select('id, name, email, trial_started_at, subdomain')
    .eq('subscription_plan', 'trial')
    .is('trial_converted_at', null);

  for (const academy of trialAcademies || []) {
    if (!academy.trial_started_at) continue;
    
    const trialStart = new Date(academy.trial_started_at);
    const daysSinceStart = Math.floor((now.getTime() - trialStart.getTime()) / (1000 * 60 * 60 * 24));

    const touchpoint = TRIAL_TOUCHPOINTS.find(t => t.day === daysSinceStart);
    if (!touchpoint) continue;

    // Send email
    if (academy.email) {
      try {
        await resend.emails.send({
          from: 'AcademyFlow <noreply@academyflow.com>',
          to: academy.email,
          subject: touchpoint.subject,
          html: `<p>${touchpoint.message}</p><p><a href="https://${academy.subdomain}.academyflow.com">Go to my academy →</a></p>`,
        });

        // Log the touchpoint
        await supabaseAdmin.from('audit_logs').insert({
          academy_id: academy.id,
          action: `trial.day${daysSinceStart}_email_sent`,
          severity: 'info',
          details: { subject: touchpoint.subject }
        });
      } catch (err: any) {
        console.error('[Trial Email] Failed:', err.message);
      }
    }
  }
}

// ONBOARDING CHECKLIST CHECKER
export async function checkOnboardingProgress(academyId: string) {
  const steps = [
    { key: 'profile_complete', check: async () => {
      const { data } = await supabaseAdmin.from('academies').select('name, logo_url').eq('id', academyId).single();
      return !!(data?.name && data?.logo_url);
    }},
    { key: 'first_student_added', check: async () => {
      const { count } = await supabaseAdmin.from('students').select('id', { count: 'exact', head: true }).eq('academy_id', academyId);
      return (count || 0) > 0;
    }},
    { key: 'first_batch_created', check: async () => {
      const { count } = await supabaseAdmin.from('batches').select('id', { count: 'exact', head: true }).eq('academy_id', academyId);
      return (count || 0) > 0;
    }},
    { key: 'first_attendance_marked', check: async () => {
      const { count } = await supabaseAdmin.from('attendance').select('id', { count: 'exact', head: true }).eq('academy_id', academyId);
      return (count || 0) > 0;
    }},
    { key: 'lichess_linked', check: async () => {
      const { count } = await supabaseAdmin.from('students').select('id', { count: 'exact', head: true }).eq('academy_id', academyId).not('lichess_username', 'is', null);
      return (count || 0) > 0;
    }},
  ];

  for (const step of steps) {
    const isComplete = await step.check();
    if (isComplete) {
      await supabaseAdmin.from('onboarding_steps').upsert({
        academy_id: academyId,
        step_key: step.key,
        completed_at: new Date().toISOString(),
      }, { onConflict: 'academy_id,step_key' });
    }
  }
}

// LEAD SCORING ENGINE
export async function scoreLeads(academyId: string) {
  const { data: leads } = await supabaseAdmin
    .from('leads')
    .select('*')
    .eq('academy_id', academyId)
    .neq('status', 'converted');

  for (const lead of leads || []) {
    let score = 0;
    const breakdown: any = {};

    // Score based on engagement signals (assuming these columns exist or are in metadata)
    // For this implementation, we use common engagement fields
    const emailOpens = lead.email_opened_count || 0;
    if (emailOpens > 0) { 
      const s = 5 * emailOpens;
      score += s; 
      breakdown.email_opens = s; 
    }
    
    if (lead.whatsapp_replied) { score += 20; breakdown.whatsapp_reply = 20; }
    if (lead.demo_attended) { score += 35; breakdown.demo = 35; }
    if (lead.trial_started) { score += 50; breakdown.trial = 50; }
    if (lead.viewed_pricing) { score += 15; breakdown.pricing_view = 15; }
    
    // Recency bonus (engaged in last 48 hours)
    const lastActivity = lead.last_activity_at ? new Date(lead.last_activity_at) : null;
    if (lastActivity && (Date.now() - lastActivity.getTime()) < 48 * 60 * 60 * 1000) {
      score += 10; breakdown.recency = 10;
    }

    const probability = score >= 80 ? 'hot' : score >= 50 ? 'high' : score >= 25 ? 'medium' : 'low';

    await supabaseAdmin.from('leads').update({
      score,
      score_breakdown: breakdown,
      conversion_probability: probability,
      last_scored_at: new Date().toISOString(),
    }).eq('id', lead.id);
  }
}

// Register cron jobs
export function startAutomationJobs() {
  // Run trial nurture check daily at 9 AM IST (3:30 AM UTC)
  cron.schedule('30 3 * * *', () => {
    console.log('[Automation] Running daily trial nurture check...');
    processTrialNurture();
  });

  // Run lead scoring and onboarding check daily at 10 AM IST (4:30 AM UTC)
  cron.schedule('30 4 * * *', async () => {
    console.log('[Automation] Running daily lead scoring and onboarding checks...');
    const { data: academies } = await supabaseAdmin.from('academies').select('id');
    for (const academy of academies || []) {
      await scoreLeads(academy.id);
      await checkOnboardingProgress(academy.id);
    }
  });

  console.log('[Automation] Automation jobs scheduled');
}
