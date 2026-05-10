import OpenAI from 'openai';
import { createClient } from '@supabase/supabase-js';

// Use service role for administrative tasks
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function gatherStudentMonthData(studentId: string, academyId: string, yearMonth: string) {
  const [year, month] = yearMonth.split('-').map(Number);
  const monthStart = new Date(year, month - 1, 1).toISOString();
  const monthEnd = new Date(year, month, 0, 23, 59, 59).toISOString();

  // Attendance this month
  const { data: attendance } = await supabaseAdmin
    .from('attendance')
    .select('status')
    .eq('student_id', studentId)
    .eq('academy_id', academyId)
    .gte('date', monthStart)
    .lte('date', monthEnd);

  const totalClasses = attendance?.length || 0;
  const present = attendance?.filter(a => a.status === 'present').length || 0;
  const attendancePct = totalClasses > 0 ? Math.round((present / totalClasses) * 100) : 0;

  // Rating data
  const { data: student } = await supabaseAdmin
    .from('students')
    .select(`
      name, 
      current_fide_rating, 
      lichess_rapid_rating, 
      coach_id
    `)
    .eq('id', studentId)
    .eq('academy_id', academyId)
    .single();

  // Fetch coach name if possible
  let coachName = 'Academy Coach';
  if (student?.coach_id) {
    const { data: coach } = await supabaseAdmin
      .from('coaches')
      .select('name')
      .eq('id', student.coach_id)
      .eq('academy_id', academyId)
      .single();
    if (coach) coachName = coach.name;
  }

  // Puzzles completed this month
  const { count: puzzlesCompleted } = await supabaseAdmin
    .from('puzzle_assignments')
    .select('id', { count: 'exact', head: true })
    .eq('student_id', studentId)
    .eq('academy_id', academyId)
    .eq('status', 'completed')
    .gte('completed_at', monthStart)
    .lte('completed_at', monthEnd);

  // Weakness profile
  const { data: weaknessProfile } = await supabaseAdmin
    .from('student_weakness_profiles')
    .select('*')
    .eq('student_id', studentId)
    .eq('academy_id', academyId)
    .single();

  // Tournaments this month
  const { data: tournaments } = await supabaseAdmin
    .from('tournament_results')
    .select('rank, performance_rating, tournament:tournaments(name)')
    .eq('student_id', studentId)
    .eq('academy_id', academyId)
    .gte('created_at', monthStart)
    .lte('created_at', monthEnd);

  return {
    studentName: student?.name,
    coachName,
    attendancePct,
    totalClasses,
    puzzlesCompleted: puzzlesCompleted || 0,
    weaknessProfile,
    tournaments: tournaments || [],
    currentRating: student?.current_fide_rating || student?.lichess_rapid_rating,
  };
}

async function generateAIReportContent(studentData: any, coachNotes: string = '') {
  const { 
    studentName, attendancePct, puzzlesCompleted, 
    weaknessProfile, tournaments, currentRating, coachName
  } = studentData;

  const prompt = `You are a chess coach writing a monthly progress report for a student's parents.
Write in a warm, encouraging, professional tone. The parents may not understand chess terminology deeply.
Use simple language. Be specific. Be positive but honest about areas for improvement.
Write EXACTLY 150 words for the summary — not more, not less.

STUDENT DATA:
- Student Name: ${studentName}
- Coach: ${coachName || 'Academy Coach'}
- Month: ${new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' })}
- Attendance: ${attendancePct}% (${attendancePct >= 80 ? 'Excellent' : attendancePct >= 60 ? 'Good' : 'Needs improvement'})
- Puzzles Completed: ${puzzlesCompleted}
- Current Rating: ${currentRating || 'Unrated'}
- Biggest Strength: ${weaknessProfile?.primary_recommendation?.includes('not') ? 'Tactical awareness' : 'Opening preparation'}
- Area Needing Work: ${weaknessProfile?.primary_recommendation || 'General improvement'}
- Tournaments This Month: ${tournaments.length}
${coachNotes ? `- Coach Notes: ${coachNotes}` : ''}

OUTPUT FORMAT (respond with valid JSON only, no markdown):
{
  "summary": "150-word parent-friendly summary",
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "areas_for_improvement": ["area 1", "area 2"],
  "training_recommendations": "2-3 sentences on what to practice next month"
}`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
    temperature: 0.7,
    max_tokens: 600,
  });

  const content = response.choices[0].message.content;
  if (!content) throw new Error('AI returned empty content');
  
  return JSON.parse(content);
}

export async function generateMonthlyReport(studentId: string, academyId: string, yearMonth: string, coachNotes: string = '') {
  // 1. Gather data
  const studentData = await gatherStudentMonthData(studentId, academyId, yearMonth);
  
  // 2. Generate AI content
  const aiContent = await generateAIReportContent(studentData, coachNotes);

  // 3. Save draft report to DB
  const { data: report, error } = await supabaseAdmin
    .from('monthly_reports')
    .upsert({
      academy_id: academyId,
      student_id: studentId,
      report_month: yearMonth,
      attendance_percentage: studentData.attendancePct,
      puzzles_completed: studentData.puzzlesCompleted,
      ai_summary: aiContent.summary,
      strengths: aiContent.strengths,
      areas_for_improvement: aiContent.areas_for_improvement,
      training_recommendations: aiContent.training_recommendations,
      coach_personal_note: coachNotes,
      status: 'draft',
    }, { onConflict: 'student_id,report_month' })
    .select()
    .single();

  if (error) throw new Error(`Failed to save report: ${error.message}`);
  return report;
}
