import cron from 'node-cron';
import { format, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import { supabase } from '../config/supabase';

/**
 * Computes and stores monthly coach performance snapshots
 * Runs nightly via cron. Can also be triggered on-demand per coach.
 */
export async function computeCoachAnalytics(coachId: string, academyId: string, period: string) {
  const [year, month] = period.split('-').map(Number);
  const periodStart = startOfMonth(new Date(year, month - 1)).toISOString();
  const periodEnd = endOfMonth(new Date(year, month - 1)).toISOString();

  // Demo metrics
  const { data: demos } = await supabase
    .from('demo_sessions')
    .select('status, demo_outcome, scheduled_at')
    .eq('coach_id', coachId)
    .eq('academy_id', academyId)
    .gte('scheduled_at', periodStart)
    .lte('scheduled_at', periodEnd);

  const demosScheduled  = demos?.length || 0;
  const demosCompleted  = demos?.filter((d: any) => d.status === 'completed').length || 0;
  const demosNoShow     = demos?.filter((d: any) => d.status === 'no_show').length || 0;
  const demosConverted  = demos?.filter((d: any) => d.demo_outcome === 'enrolled').length || 0;
  const conversionRate  = demosCompleted > 0
    ? Math.round((demosConverted / demosCompleted) * 100 * 100) / 100
    : 0;

  // Best conversion slots
  const convertedDemos = demos?.filter((d: any) => d.demo_outcome === 'enrolled') || [];
  const hourCounts: Record<number, number> = {};
  const dayCounts: Record<number, number> = {};
  
  convertedDemos.forEach((d: any) => {
    const h = new Date(d.scheduled_at).getHours();
    const day = new Date(d.scheduled_at).getDay();
    hourCounts[h] = (hourCounts[h] || 0) + 1;
    dayCounts[day] = (dayCounts[day] || 0) + 1;
  });

  const bestHour = Object.keys(hourCounts).length > 0
    ? parseInt(Object.entries(hourCounts).sort((a,b) => b[1]-a[1])[0][0])
    : null;
  const bestDay = Object.keys(dayCounts).length > 0
    ? parseInt(Object.entries(dayCounts).sort((a,b) => b[1]-a[1])[0][0])
    : null;

  // Feedback ratings
  const { data: feedback } = await supabase
    .from('demo_feedback')
    .select('parent_rating, coach_conversion_confidence')
    .eq('coach_id', coachId)
    .eq('academy_id', academyId)
    .gte('created_at', periodStart)
    .lte('created_at', periodEnd);

  const ratings = (feedback || []).map((f: any) => f.parent_rating).filter(Boolean);
  const confidences = (feedback || []).map((f: any) => f.coach_conversion_confidence).filter(Boolean);
  const avgParentRating = ratings.length > 0
    ? Math.round(ratings.reduce((a: number, b: number) => a+b, 0) / ratings.length * 100) / 100 : 0;
  const avgConfidence = confidences.length > 0
    ? Math.round(confidences.reduce((a: number, b: number) => a+b, 0) / confidences.length * 100) / 100 : 0;

  // Student retention (requires students to have coach_id)
  const { count: activeStart } = await supabase
    .from('students')
    .select('id', { count: 'exact', head: true })
    .eq('academy_id', academyId)
    .eq('coach_id', coachId)
    .eq('is_active', true)
    .lte('created_at', periodStart);

  const { count: churned } = await supabase
    .from('students')
    .select('id', { count: 'exact', head: true })
    .eq('academy_id', academyId)
    .eq('coach_id', coachId)
    .eq('is_active', false)
    .gte('updated_at', periodStart)
    .lte('updated_at', periodEnd);

  const studentsRetained = Math.max(0, (activeStart || 0) - (churned || 0));
  const retentionRate = (activeStart || 0) > 0
    ? Math.round(studentsRetained / (activeStart || 1) * 100) : 100;

  const snapshot = {
    academy_id: academyId, 
    coach_id: coachId, 
    period,
    demos_scheduled: demosScheduled, 
    demos_completed: demosCompleted,
    demos_no_show: demosNoShow, 
    demos_converted: demosConverted,
    conversion_rate: conversionRate,
    students_retained: studentsRetained, 
    students_churned: churned || 0,
    retention_rate: retentionRate,
    avg_parent_rating: avgParentRating, 
    avg_coach_confidence: avgConfidence,
    best_day_of_week: bestDay, 
    best_hour_of_day: bestHour,
    computed_at: new Date().toISOString(),
  };

  await supabase
    .from('coach_analytics_snapshots')
    .upsert(snapshot, { onConflict: 'coach_id,period' });

  // Update lifetime stats on the coach's user record
  await supabase
    .from('users')
    .update({ demo_conversion_rate: conversionRate, avg_demo_rating: avgParentRating })
    .eq('id', coachId);

  return snapshot;
}

export async function computeAllCoachAnalytics() {
  const periods = [0, 1].map(i => format(subMonths(new Date(), i), 'yyyy-MM'));
  const { data: coaches } = await supabase
    .from('users')
    .select('id, academy_id')
    .eq('role', 'coach');

  for (const coach of coaches || []) {
    for (const period of periods) {
      await computeCoachAnalytics(coach.id, coach.academy_id, period)
        .catch(err => console.error(`[Analytics] Failed coach ${coach.id}:`, err.message));
      await new Promise(r => setTimeout(r, 150));
    }
  }
  console.log(`[Analytics] Computed for ${coaches?.length || 0} coaches`);
}

export function startAnalyticsCron() {
  // 2 AM IST = 8:30 PM UTC
  cron.schedule('30 20 * * *', () => {
    computeAllCoachAnalytics().catch(e => console.error(e));
  }, { timezone: 'UTC' });
  console.log('[Analytics] Nightly cron scheduled (2 AM IST)');
}
