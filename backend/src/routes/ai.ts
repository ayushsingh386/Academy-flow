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
  const lead_id = req.body.lead_id || req.body.leadId;
  const { academyId } = req;

  if (!lead_id) return sendError(res, 'lead_id required', 400);

  try {
    const { data: lead } = await req.supabase!
      .from('leads')
      .select('*, interactions:lead_activities(*), demos(*)')
      .eq('id', lead_id)
      .eq('academy_id', academyId)
      .single();

    if (!lead) return sendError(res, 'Lead not found', 404);

    const prompt = `You are a Conversion Intent Predictor for a premium chess academy. 
Analyze the following lead data and determine their "Hotness Score" (0-100%).
A score of 100% means they are extremely likely to enroll immediately.

Lead Info:
- Name: ${lead.student_name}
- Age: ${lead.student_age}
- Level: ${lead.student_level}
- Source: ${lead.source}
- Stage: ${lead.stage}

Activity History:
${(lead.interactions || []).map((i: any) => `- [${i.created_at}] ${i.content}`).join('\n') || 'No activities found'}

Demo Status:
${(lead.demos || []).map((d: any) => `- ${d.demo_time}: ${d.status}`).join('\n') || 'No demos scheduled'}

Return ONLY a JSON object:
{
  "score": number,
  "label": "HOT" | "WARM" | "COLD",
  "reason": "1-2 sentence explanation of why this score was given and what the sales team should do next"
}`;

    const raw = await callGemini(prompt);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { score: 50, label: 'WARM', reason: 'Analyzing behavior...' };

    await req.supabase!.from('leads').update({ 
      ai_score: result.score, 
      ai_score_reason: result.reason,
      last_scored_at: new Date().toISOString()
    }).eq('id', lead_id);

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

        await req.supabase!.from('leads').update({ 
          lead_score: score,
          score: score,
          ai_score: score,
          last_scored_at: new Date().toISOString()
        }).eq('id', lead.id).eq('academy_id', academyId);
        scored++;
      } catch {
        // Ignore errors for individual leads
      }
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

// POST /ai/parent-update
router.post('/parent-update', requireAuth, requireFeature('ai'), async (req: AuthRequest, res) => {
  const { student_id } = req.body;
  const { academyId } = req;

  if (!student_id) return sendError(res, 'student_id required', 400);

  try {
    const student = await req.supabase!
      .from('students')
      .select('*, coaches(name), batches(name)')
      .eq('id', student_id)
      .eq('academy_id', academyId)
      .single()
      .then(res => res.data);

    if (!student) return sendError(res, 'Student not found', 404);

    const [
      { data: attendance },
      { data: syllabus },
      { data: payments },
      { data: assignments },
      { data: completions }
    ] = await Promise.all([
      req.supabase!.from('attendance').select('status, date').eq('student_id', student_id).eq('academy_id', academyId),
      student.batch_id 
        ? req.supabase!.from('batch_syllabus').select('topic, completed_at').eq('batch_id', student.batch_id).eq('academy_id', academyId).eq('status', 'COMPLETED')
        : Promise.resolve({ data: [] }),
      req.supabase!.from('payments').select('amount, status, due_date').eq('student_id', student_id).eq('academy_id', academyId),
      student.batch_id
        ? req.supabase!.from('assignments').select('id, title, due_date').or(`batch_id.eq.${student.batch_id},student_id.eq.${student_id}`).eq('academy_id', academyId)
        : req.supabase!.from('assignments').select('id, title, due_date').eq('student_id', student_id).eq('academy_id', academyId),
      req.supabase!.from('assignment_completions').select('assignment_id, completed_at, score').eq('student_id', student_id).eq('academy_id', academyId)
    ]);

    const total = attendance?.length || 0;
    const present = attendance?.filter((a: any) => a.status === 'PRESENT').length || 0;
    const attPct = total > 0 ? Math.round((present / total) * 100) : 0;
    const completedSyllabus = syllabus?.map((s: any) => s.topic) || [];

    const completedPayments = payments?.filter((p: any) => p.status === 'COMPLETED') || [];
    const pendingPayments = payments?.filter((p: any) => p.status === 'PENDING' || p.status === 'OVERDUE') || [];
    const totalPaidAmount = completedPayments.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);
    const totalPendingAmount = pendingPayments.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);

    const completedAssignmentIds = new Set(completions?.map((c: any) => c.assignment_id) || []);
    const totalAssignmentsCount = assignments?.length || 0;
    const completedAssignmentsCount = assignments?.filter((a: any) => completedAssignmentIds.has(a.id)).length || 0;
    const completedAssignmentNames = assignments?.filter((a: any) => completedAssignmentIds.has(a.id)).map((a: any) => a.title) || [];
    const pendingAssignmentNames = assignments?.filter((a: any) => !completedAssignmentIds.has(a.id)).map((a: any) => a.title) || [];

    const prompt = `You are a helpful, empathetic Chess Academy Coach. Write an encouraging, professional 3-paragraph narrative progress update for the parent of ${student.name} (${student.parent_name || 'Parent'}).
    
    Data for context:
    - Attendance: ${attPct}% (${present}/${total} sessions present)
    - Completed Batch Syllabus Topics: ${completedSyllabus.length > 0 ? completedSyllabus.join(', ') : 'None recorded yet'}
    - Homework/Assignments Completion: ${completedAssignmentsCount}/${totalAssignmentsCount} completed
      * Completed assignments: ${completedAssignmentNames.slice(-3).join(', ') || 'None'}
      * Pending assignments: ${pendingAssignmentNames.slice(-3).join(', ') || 'None'}
    - Fee Status: Paid ₹${totalPaidAmount} (Completed transactions: ${completedPayments.length}), Pending ₹${totalPendingAmount} (Pending/Overdue transactions: ${pendingPayments.length})
    - Current Lichess Blitz Rating: ${student.lichess_rating_blitz || 'N/A'}
    - Current Lichess Puzzle Rating: ${student.lichess_rating_puzzle || 'N/A'}
    - Coach Feedback: ${student.internal_notes || 'Focusing well during games.'}

    Structure the update strictly into 3 paragraphs:
    1. Greeting & Engagement: Comment on their attendance and general enthusiasm in class.
    2. Technical Growth: Explain the progress in syllabus topics/homework and how their Lichess ratings reflect their improving tactical/strategic depth. Keep fees mention extremely professional and secondary, if mentioned at all, or focus purely on scheduling/attendance alignment.
    3. Future Focus: Suggest a specific area for improvement and end with a high-energy, encouraging sign-off.
    
    Style: Professional but warm. Sign off as "Coach ${student.coaches?.name || 'at the Academy'}".
    Return ONLY the text of the message, no markdown formatting.`;

    const message = await callGemini(prompt);
    
    // Persist to student record as well for easy access
    await req.supabase!.from('students').update({
      last_ai_report: message,
      report_generated_at: new Date().toISOString()
    }).eq('id', student_id);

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
    const student = await req.supabase!
      .from('students')
      .select('*, coaches(name), batches(name)')
      .eq('id', student_id)
      .eq('academy_id', academyId)
      .single()
      .then(res => res.data);

    if (!student) return sendError(res, 'Student not found', 404);

    const [
      { data: attendance },
      { data: syllabus },
      { data: payments },
      { data: assignments },
      { data: completions }
    ] = await Promise.all([
      req.supabase!.from('attendance').select('status, date').eq('student_id', student_id).eq('academy_id', academyId),
      student.batch_id 
        ? req.supabase!.from('batch_syllabus').select('topic, completed_at').eq('batch_id', student.batch_id).eq('academy_id', academyId).eq('status', 'COMPLETED')
        : Promise.resolve({ data: [] }),
      req.supabase!.from('payments').select('amount, status, due_date').eq('student_id', student_id).eq('academy_id', academyId),
      student.batch_id
        ? req.supabase!.from('assignments').select('id, title, due_date').or(`batch_id.eq.${student.batch_id},student_id.eq.${student_id}`).eq('academy_id', academyId)
        : req.supabase!.from('assignments').select('id, title, due_date').eq('student_id', student_id).eq('academy_id', academyId),
      req.supabase!.from('assignment_completions').select('assignment_id, completed_at, score').eq('student_id', student_id).eq('academy_id', academyId)
    ]);

    const total = attendance?.length || 0;
    const present = attendance?.filter((a: any) => a.status === 'PRESENT').length || 0;
    const attPct = total > 0 ? Math.round((present / total) * 100) : 0;
    const completedSyllabus = syllabus?.map((s: any) => s.topic) || [];

    const completedPayments = payments?.filter((p: any) => p.status === 'COMPLETED') || [];
    const pendingPayments = payments?.filter((p: any) => p.status === 'PENDING' || p.status === 'OVERDUE') || [];
    const totalPaidAmount = completedPayments.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);
    const totalPendingAmount = pendingPayments.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);

    const completedAssignmentIds = new Set(completions?.map((c: any) => c.assignment_id) || []);
    const totalAssignmentsCount = assignments?.length || 0;
    const completedAssignmentsCount = assignments?.filter((a: any) => completedAssignmentIds.has(a.id)).length || 0;
    const completedAssignmentNames = assignments?.filter((a: any) => completedAssignmentIds.has(a.id)).map((a: any) => a.title) || [];

    const prompt = `Generate a bi-monthly chess progress report for student ${student.name}. 
    
    Student Data:
    - Attendance: ${attPct}% (${present}/${total} sessions)
    - Completed Batch Syllabus Topics: ${completedSyllabus.join(', ') || 'None'}
    - Homework/Assignments: Completed ${completedAssignmentsCount}/${totalAssignmentsCount} (${completedAssignmentNames.join(', ') || 'None'})
    - Fees status: Paid: ₹${totalPaidAmount}, Pending: ₹${totalPendingAmount}
    - Lichess Blitz: ${student.lichess_rating_blitz || 'N/A'}, Puzzle: ${student.lichess_rating_puzzle || 'N/A'}
    
    Return ONLY a valid JSON object matching this structure:
    {
      "summary": "1-2 sentence overall summary of the student's behavior and performance",
      "attendance_rate": "${attPct}%",
      "syllabus_progress": "Summary of completed topics: ${completedSyllabus.slice(-3).join(', ') || 'None'}",
      "homework_completion": "${completedAssignmentsCount}/${totalAssignmentsCount} assignments",
      "lichess_stats": "Blitz: ${student.lichess_rating_blitz || 'N/A'}, Puzzles: ${student.lichess_rating_puzzle || 'N/A'}",
      "fees_status": "Paid: ₹${totalPaidAmount}, Pending: ₹${totalPendingAmount}",
      "recommendations": "Proactive chess coaching tips for the next month"
    }`;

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


// ─── 4. CHURN PREDICTION ──────────────────────────────────────────────────────
// POST /ai/predict-churn
router.post('/predict-churn', requireAuth, requireFeature('ai'), async (req: AuthRequest, res) => {
  const { student_id } = req.body;
  const { academyId } = req;

  if (!student_id) return sendError(res, 'student_id required', 400);

  try {
    const { data: student } = await req.supabase!
      .from('students')
      .select('*, attendance(*), progress:student_curriculum_progress(*)')
      .eq('id', student_id)
      .eq('academy_id', academyId)
      .single();

    if (!student) return sendError(res, 'Student not found', 404);

    const prompt = `You are a Student Success Analyst for a chess academy. 
Analyze the student's data and predict the probability of them dropping out (Churn Risk).

Student: ${student.name}
Level: ${student.level}
Joined: ${student.created_at}
Last 10 Attendance Logs: ${JSON.stringify(student.attendance?.slice(-10))}
Syllabus Progress: ${student.progress?.filter((p: any) => p.status === 'completed').length} modules completed.

Predict the risk (0-100%) and identify 3 key indicators.
Return ONLY JSON:
{
  "risk_score": number,
  "status": "LOW" | "MEDIUM" | "HIGH",
  "indicators": string[],
  "recommendation": "1-2 sentence proactive coaching advice"
}`;

    const raw = await callGemini(prompt);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { risk_score: 10, status: 'LOW', indicators: [], recommendation: 'Keep engaging.' };

    // Cache this as an insight
    if (academyId) {
      await cacheInsight(req.supabase!, academyId, 'student', student_id, 'churn_risk', result);
    }

    sendSuccess(res, result);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

// ─── 5. LEAD FOLLOW-UP DRAFTER ───────────────────────────────────────────────
// POST /ai/draft-followup
router.post('/draft-followup', requireAuth, requireFeature('ai'), async (req: AuthRequest, res) => {
  const { lead_id, channel = 'whatsapp' } = req.body;
  const { academyId } = req;

  if (!lead_id) return sendError(res, 'lead_id required', 400);

  try {
    const { data: lead } = await req.supabase!
      .from('leads')
      .select('*, interactions:lead_activities(*)')
      .eq('id', lead_id)
      .eq('academy_id', academyId)
      .single();

    if (!lead) return sendError(res, 'Lead not found', 404);

    const prompt = `Draft a personalized ${channel} follow-up message for a potential chess student/parent.
Lead: ${lead.student_name}
Source: ${lead.source}
Last Interaction: ${lead.interactions?.[0]?.content || 'None'}
Trial Attended: ${lead.trial_attended ? 'Yes' : 'No'}

Make it professional, encouraging, and focused on cognitive benefits of chess.
Return ONLY JSON:
{
  "message": string,
  "subject": string (if email)
}`;

    const raw = await callGemini(prompt);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { message: 'Hello, following up on your interest in chess.' };

    sendSuccess(res, result);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

export default router;


