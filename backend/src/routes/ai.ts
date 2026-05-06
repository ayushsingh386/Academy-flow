import { Router } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { requireFeature } from '../middleware/subscription';
import { sendSuccess, sendError } from '../utils/response';
import { callGemini, truncateText } from '../utils/gemini';
import { SupabaseClient } from '@supabase/supabase-js';

const router = Router();

// Helper: cache insight in DB
async function cacheInsight(supabase: SupabaseClient, academyId: string, entityType: string, entityId: string, insightType: string, content: any) {
  await supabase.from('ai_insights').upsert([{
    academy_id: academyId,
    entity_type: entityType,
    entity_id: entityId,
    insight_type: insightType,
    content,
    model_used: 'gemini-2.0-flash',
  }], { onConflict: 'entity_type,entity_id,insight_type' }).select();
}

// ─── 1. SMART LEAD SCORING ────────────────────────────────────────────────────
// POST /ai/lead-score
router.post('/lead-score', requireAuth, requireFeature('ai'), async (req: AuthRequest, res) => {
  const { lead_id } = req.body;
  const { academyId } = req;

  if (!lead_id) return sendError(res, 'lead_id required', 400);

  try {
    // Fetch lead + activities
    const { data: lead } = await req.supabase!
      .from('leads')
      .select('*, lead_activities(*), demos(*)')
      .eq('id', lead_id)
      .eq('academy_id', academyId)
      .single();

    if (!lead) return sendError(res, 'Lead not found', 404);

    const activityCount = lead.lead_activities?.length || 0;
    const demoScheduled = lead.demos?.length > 0;
    const demoCompleted = lead.demos?.some((d: any) => d.status === 'COMPLETED');
    const daysSinceContact = lead.last_contacted_at
      ? Math.floor((Date.now() - new Date(lead.last_contacted_at).getTime()) / (1000 * 60 * 60 * 24))
      : 999;
    const stage = lead.stage;

    const prompt = `You are a CRM lead scoring engine for a chess academy. 
Analyze this lead and return ONLY a JSON object with keys: score (0-100 integer), label ("Hot"|"Warm"|"Cold"), reasoning (1 sentence).

Lead data:
- Stage: ${stage}
- Source: ${lead.source || 'Unknown'}
- Activity count: ${activityCount}
- Demo scheduled: ${demoScheduled}
- Demo completed: ${demoCompleted}
- Days since last contact: ${daysSinceContact}
- Follow-up status: ${lead.follow_up_status}
- Lead status: ${lead.lead_status}

Scoring guidance:
- 80-100: Hot lead, recently engaged, demo completed or scheduled, high activity
- 50-79: Warm lead, some engagement, demo pending
- 0-49: Cold lead, no recent contact, no demo, inactive

Return ONLY valid JSON, no markdown, no explanation.`;

    const raw = await callGemini(prompt);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { score: 50, label: 'Warm', reasoning: 'Insufficient data' };

    // Update lead score in DB
    await req.supabase!.from('leads').update({ lead_score: result.score }).eq('id', lead_id).eq('academy_id', academyId);
    await cacheInsight(req.supabase!, academyId as string, 'lead', lead_id, 'lead_score', result);

    sendSuccess(res, result, 'Lead scored');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// POST /ai/score-all-leads — batch score all leads for the academy
router.post('/score-all-leads', requireAuth, requireFeature('ai'), async (req: AuthRequest, res) => {
  const { academyId } = req;
  try {
    const { data: leads } = await req.supabase!
      .from('leads')
      .select('id, stage, source, last_contacted_at, follow_up_status, lead_status')
      .eq('academy_id', academyId)
      .neq('stage', 'CONVERTED')
      .neq('stage', 'LOST');

    if (!leads?.length) return sendSuccess(res, { scored: 0 }, 'No active leads to score');

    let scored = 0;
    for (const lead of leads) {
      try {
        const daysSince = lead.last_contacted_at
          ? Math.floor((Date.now() - new Date(lead.last_contacted_at).getTime()) / (1000 * 60 * 60 * 24))
          : 999;

        // Simple deterministic scoring
        let score = 50;
        if (lead.stage === 'DEMO_COMPLETED') score += 30;
        else if (lead.stage === 'DEMO_SCHEDULED') score += 20;
        else if (lead.stage === 'CONTACTED') score += 10;
        if (daysSince < 3) score += 15;
        else if (daysSince < 7) score += 5;
        else if (daysSince > 30) score -= 20;
        if (lead.follow_up_status === 'missed') score -= 10;
        if (lead.lead_status === 'cold') score -= 15;
        score = Math.max(0, Math.min(100, score));

        await req.supabase!.from('leads').update({ lead_score: score }).eq('id', lead.id).eq('academy_id', academyId);
        scored++;
      } catch {}
    }
    sendSuccess(res, { scored, total: leads.length }, `Scored ${scored} leads`);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// ─── 2. LESSON PLAN GENERATOR ─────────────────────────────────────────────────
router.post('/lesson-plan', requireAuth, requireFeature('ai'), async (req: AuthRequest, res) => {
  const { student_id, weeks = 4 } = req.body;
  const { academyId } = req;

  if (!student_id) return sendError(res, 'student_id required', 400);

  try {
    const { data: student } = await req.supabase!
      .from('students')
      .select('*, coaches(name), batches(name, level)')
      .eq('id', student_id)
      .eq('academy_id', academyId)
      .single();

    if (!student) return sendError(res, 'Student not found', 404);

    // Fetch recent performance assessments
    const { data: performance } = await req.supabase!
      .from('performance')
      .select('rating, remarks, assessment_date')
      .eq('student_id', student_id)
      .eq('academy_id', academyId)
      .order('assessment_date', { ascending: false })
      .limit(5);

    const perfSummary = performance?.map(p =>
      `Assessment on ${p.assessment_date}: rating ${p.rating}/5 — ${p.remarks}`
    ).join('\n') || 'No past assessments';

    const prompt = `You are an expert chess coach AI for an academy CRM system.

Student Profile:
- Name: ${student.name}
- Age: ${student.age}
- Level: ${student.level || student.batches?.level || 'Unknown'}
- Current Rating: ${student.rating}
- Lichess rating (blitz): ${student.lichess_rating_blitz || 'Not set'}
- Coach: ${student.coaches?.name || 'Unassigned'}
- Batch: ${student.batches?.name || 'None'}

Recent Coach Assessments:
${perfSummary}

Create a structured ${weeks}-week chess lesson plan in JSON format.
Return ONLY valid JSON, no markdown.`;

    const raw = await callGemini(prompt);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const plan = jsonMatch ? JSON.parse(jsonMatch[0]) : { error: 'Could not generate plan' };

    await cacheInsight(req.supabase!, academyId as string, 'student', student_id, 'lesson_plan', plan);

    sendSuccess(res, { plan, student_name: student.name }, 'Lesson plan generated');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// ─── 3. DEMO NOTES SUMMARIZER ─────────────────────────────────────────────────
router.post('/demo-summary', requireAuth, requireFeature('ai'), async (req: AuthRequest, res) => {
  const { demo_id, notes: rawNotes, student_name, level } = req.body;
  const { academyId } = req;

  try {
    let notes = rawNotes;
    let studentName = student_name;
    let studentLevel = level;

    if (demo_id) {
      const { data: demo } = await req.supabase!
        .from('demos')
        .select('*, leads(student_name, level: stage), coaches(name)')
        .eq('id', demo_id)
        .eq('academy_id', academyId)
        .single();
      if (!demo) return sendError(res, 'Demo not found', 404);
      notes = demo.notes;
      studentName = demo.leads?.student_name;
      studentLevel = demo.leads?.level;
    }

    if (!notes) return sendError(res, 'No notes to summarize', 400);

    const prompt = `You are a chess academy CRM assistant. Summarize these raw demo session notes for student ${studentName || 'Unknown'}.
Return ONLY valid JSON.`;

    const raw = await callGemini(prompt);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const summary = jsonMatch ? JSON.parse(jsonMatch[0]) : { summary: raw };

    if (demo_id) {
      await cacheInsight(req.supabase!, academyId as string, 'demo', demo_id, 'demo_summary', summary);
      await req.supabase!.from('demos')
        .update({ notes: summary.summary })
        .match({ id: demo_id, academy_id: academyId });
    }

    sendSuccess(res, summary, 'Demo summarized');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// ─── 4. PARENT COMMUNICATION DRAFTER ─────────────────────────────────────────
router.post('/parent-update', requireAuth, requireFeature('ai'), async (req: AuthRequest, res) => {
  const { student_id } = req.body;
  const { academyId } = req;

  if (!student_id) return sendError(res, 'student_id required', 400);

  try {
    const [{ data: student }, { data: attendance }, { data: performance }] = await Promise.all([
      req.supabase!.from('students').select('*, coaches(name), batches(name)').eq('id', student_id).eq('academy_id', academyId).single(),
      req.supabase!.from('attendance').select('status').eq('student_id', student_id).eq('academy_id', academyId),
      req.supabase!.from('performance').select('rating, remarks, assessment_date').eq('student_id', student_id).eq('academy_id', academyId).order('assessment_date', { ascending: false }).limit(3),
    ]);

    if (!student) return sendError(res, 'Student not found', 404);

    const total = attendance?.length || 0;
    const present = attendance?.filter((a: any) => a.status === 'PRESENT').length || 0;
    const attPct = total > 0 ? Math.round((present / total) * 100) : 0;

    const prompt = `Write a warm WhatsApp update for parent of ${student.name}. Attendance: ${present}/${total}.
Return ONLY the message text.`;

    const message = await callGemini(prompt);
    await cacheInsight(req.supabase!, academyId as string, 'student', student_id, 'parent_update', { message });

    sendSuccess(res, { message, student_name: student.name, parent_name: student.parent_name }, 'Parent update drafted');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// ─── 5. BI-MONTHLY PROGRESS REPORT ──────────────────────────────────────────
router.get('/reports/:student_id', requireAuth, async (req: AuthRequest, res) => {
  const { student_id } = req.params;
  const { academyId } = req;

  try {
    const { data, error } = await req.supabase!
      .from('student_reports')
      .select('*')
      .eq('student_id', student_id)
      .eq('academy_id', academyId)
      .order('generated_at', { ascending: false });

    if (error) throw error;
    sendSuccess(res, data);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

router.post('/generate-report', requireAuth, requireFeature('ai'), async (req: AuthRequest, res) => {
  const { student_id } = req.body;
  const { academyId } = req;

  if (!student_id) return sendError(res, 'student_id required', 400);

  try {
    const [
      { data: student }, 
      { data: attendance }, 
      { data: performance },
      { data: assignments }
    ] = await Promise.all([
      req.supabase!.from('students').select('*, coaches(name), batches(name)').eq('id', student_id).eq('academy_id', academyId).single(),
      req.supabase!.from('attendance').select('status, date').eq('student_id', student_id).eq('academy_id', academyId).order('date', { ascending: false }).limit(20),
      req.supabase!.from('performance').select('rating, remarks, assessment_date').eq('student_id', student_id).eq('academy_id', academyId).order('assessment_date', { ascending: false }).limit(5),
      req.supabase!.from('assignments').select('title, assignment_type, created_at').eq('academy_id', academyId).limit(10)
    ]);

    if (!student) return sendError(res, 'Student not found', 404);

    const prompt = `Generate a bi-monthly chess progress report for student ${student.name}. Return ONLY valid JSON.`;

    const raw = await callGemini(prompt);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const content = jsonMatch ? JSON.parse(jsonMatch[0]) : { summary: raw };

    const { data: report, error: reportErr } = await req.supabase!
      .from('student_reports')
      .insert([{
        academy_id: academyId,
        student_id,
        content,
        report_type: 'BI_MONTHLY'
      }])
      .select()
      .single();

    if (reportErr) throw reportErr;

    sendSuccess(res, report, 'Bi-monthly report generated');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;

