import express, { Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { requireAuth, requireRole, AuthRequest } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';
import { generateMonthlyReport } from '../services/reportGenerationService';
import { generatePDFBuffer, uploadToSupabase } from '../services/pdfService';

const router = express.Router();

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

/**
 * @route   POST /api/reports/generate
 * @desc    Generate a single student's monthly report using AI
 * @access  Private (Owner, Admin, Coach)
 */
router.post('/generate', requireAuth, requireRole(['Owner', 'Admin', 'Coach']), async (req: AuthRequest, res: Response) => {
  const { student_id, year_month, coach_notes } = req.body;
  
  if (!student_id || !year_month) {
    return sendError(res, 'student_id and year_month required', 400);
  }

  // Respond immediately, generate in background
  sendSuccess(res, { message: 'Report generation started', student_id, year_month });

  generateMonthlyReport(student_id, req.academyId!, year_month, coach_notes)
    .catch(err => console.error('[ReportGen] Failed:', err.message));
});

/**
 * @route   POST /api/reports/generate-batch
 * @desc    Generate reports for entire batch (staggered)
 * @access  Private (Owner, Admin)
 */
router.post('/generate-batch', requireAuth, requireRole(['Owner', 'Admin']), async (req: AuthRequest, res: Response) => {
  const { batch_id, year_month } = req.body;
  
  if (!year_month) {
    return sendError(res, 'year_month required', 400);
  }

  let query = supabaseAdmin
    .from('students')
    .select('id')
    .eq('academy_id', req.academyId)
    .eq('is_active', true);

  if (batch_id) {
    query = query.eq('batch_id', batch_id);
  }

  const { data: students } = await query;

  if (!students || students.length === 0) {
    return sendError(res, 'No active students found in this batch', 404);
  }

  sendSuccess(res, { message: `Generating ${students.length} reports`, count: students.length });

  // Stagger generation to avoid API rate limits
  (async () => {
    for (const student of students) {
      try {
        await generateMonthlyReport(student.id, req.academyId!, year_month);
        // Pause to stay within AI API rate limits
        await new Promise(r => setTimeout(r, 2000)); 
      } catch (err: any) {
        console.error(`[ReportGen] Batch failed for student ${student.id}:`, err.message);
      }
    }
  })();
});

/**
 * @route   GET /api/reports
 * @desc    List monthly reports for the academy
 * @access  Private
 */
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  const { month, status, student_id } = req.query;
  
  let query = supabaseAdmin
    .from('monthly_reports')
    .select('*, students(name, batch_id)')
    .eq('academy_id', req.academyId)
    .order('created_at', { ascending: false });

  if (month) query = query.eq('report_month', month);
  if (status) query = query.eq('status', status);
  if (student_id) query = query.eq('student_id', student_id);

  const { data, error } = await query;
  
  if (error) {
    console.error('[Reports GET Error]', error);
    return sendError(res, error.message);
  }

  // Map to match frontend expected 'student' property if it expects singular
  const mappedData = (data || []).map(r => ({
    ...r,
    student: r.students
  }));

  sendSuccess(res, mappedData);
});

/**
 * @route   PATCH /api/reports/:id/approve
 * @desc    Approve a draft report
 * @access  Private (Owner, Admin, Coach)
 */
router.patch('/:id/approve', requireAuth, requireRole(['Owner', 'Admin', 'Coach']), async (req: AuthRequest, res: Response) => {
  const { coach_personal_note } = req.body;
  
  const { error } = await supabaseAdmin
    .from('monthly_reports')
    .update({ 
      status: 'approved', 
      coach_personal_note 
    })
    .eq('id', req.params.id)
    .eq('academy_id', req.academyId);
    
  if (error) return sendError(res, error.message);
  sendSuccess(res, { success: true });
});

/**
 * @route   POST /api/reports/:id/publish
 * @desc    Generate PDF and publish report to parents
 * @access  Private (Owner, Admin, Coach)
 */
router.post('/:id/publish', requireAuth, requireRole(['Owner', 'Admin', 'Coach']), async (req: AuthRequest, res: Response) => {
  try {
    const { coach_personal_note } = req.body;

    // 1. Update notes first if provided
    if (coach_personal_note !== undefined) {
      await supabaseAdmin
        .from('monthly_reports')
        .update({ coach_personal_note })
        .eq('id', req.params.id)
        .eq('academy_id', req.academyId);
    }

    // 2. Get report details
    const { data: report, error: reportError } = await supabaseAdmin
      .from('monthly_reports')
      .select('*, students(name, academies(academy_name))')
      .eq('id', req.params.id)
      .eq('academy_id', req.academyId)
      .single();

    if (reportError || !report) throw new Error('Report not found');

    // Manual mapping for compatibility
    const compatReport = {
      ...report,
      student: {
        ...report.students,
        academy: {
          name: report.students?.academies?.academy_name
        }
      }
    };

    // 2. Prepare PDF data
    const pdfData = {
      academyName: compatReport.student.academy.name || 'Chess Academy',
      studentName: compatReport.student.name,
      monthYear: new Date(compatReport.report_month + '-01').toLocaleString('en-US', { month: 'long', year: 'numeric' }),
      attendance: compatReport.attendance_percentage,
      puzzles: compatReport.puzzles_completed,
      summary: compatReport.ai_summary,
      strengths: compatReport.strengths,
      improvements: compatReport.areas_for_improvement,
      recommendations: compatReport.training_recommendations,
      coachNote: compatReport.coach_personal_note,
    };

    // 3. Generate PDF
    const buffer = await generatePDFBuffer(pdfData);
    
    // 4. Upload to Storage
    const fileName = `reports/${req.academyId}/${report.report_month}/${report.student_id}.pdf`;
    const publicUrl = await uploadToSupabase(buffer, fileName);

    // 5. Update DB
    const { error: updateError } = await supabaseAdmin
      .from('monthly_reports')
      .update({ 
        status: 'published',
        pdf_url: publicUrl,
        published_at: new Date().toISOString()
      })
      .eq('id', req.params.id);

    if (updateError) throw updateError;

    sendSuccess(res, { pdf_url: publicUrl }, 'Report published successfully');
  } catch (err: any) {
    console.error('[Publish] Failed:', err.message);
    sendError(res, err.message);
  }
});

export default router;
