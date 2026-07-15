import express, { Response } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import { sendSuccess, sendError } from '../utils/response';
import { runFeeReminders, buildParameters } from '../services/fee-reminders';
import { sendWhatsAppTemplate } from '../utils/whatsapp';
import { appendReminderLogToSheet } from '../services/gsheets-reminders';

const cronRouter = express.Router();
const adminRouter = express.Router();

function calculateNextDueDate(currentDueDateStr: string, billingMode: string | null | undefined): string {
  if (!currentDueDateStr) {
    return new Date().toISOString().split('T')[0];
  }
  const [year, month, day] = currentDueDateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day); // month is 0-indexed

  const mode = (billingMode || '').toLowerCase();
  if (mode === 'yearly') {
    date.setFullYear(date.getFullYear() + 1);
  } else {
    // default to monthly
    date.setMonth(date.getMonth() + 1);
  }

  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// ── CRON ROUTER ──
cronRouter.get('/', async (req, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    await runFeeReminders();
    res.json({ success: true });
  } catch (err: any) {
    console.error('Fee reminder cron route failed:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── ADMIN ROUTER ──

// GET Enrollments
adminRouter.get('/enrollments', requireAuth, requireRole('COACH'), async (req: AuthRequest, res: Response) => {
  try {
    const { data, error } = await req.supabase!
      .from('student_enrollments')
      .select(`
        *,
        student:student_id (id, name, is_archived),
        branch:branch_id (id, name),
        coach:coach_id (id, name)
      `)
      .eq('academy_id', req.academyId)
      .order('fee_due_date', { ascending: true });

    if (error) throw error;
    sendSuccess(res, data, 'Enrollments retrieved successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// POST Enrollment
adminRouter.post('/enrollments', requireAuth, requireRole('COACH'), async (req: AuthRequest, res: Response) => {
  try {
    const { 
      student_name, mobile, email, program, fee_amount, fee_due_date, fee_paid,
      student_id, level, branch_id, coach_id, enrolling_person, billing_mode
    } = req.body;
    
    if (!student_name || !mobile || !program || !fee_amount || !fee_due_date) {
      return sendError(res, 'Missing required fields', 400);
    }

    const { data, error } = await req.supabase!
      .from('student_enrollments')
      .insert([{
        academy_id: req.academyId,
        student_name,
        mobile,
        email: email || null,
        program,
        fee_amount,
        fee_due_date,
        fee_paid: fee_paid || false,
        fee_paid_at: fee_paid ? new Date().toISOString() : null,
        student_id: student_id || null,
        level: level || null,
        branch_id: branch_id || null,
        coach_id: coach_id || null,
        enrolling_person: enrolling_person || null,
        billing_mode: billing_mode || null
      }])
      .select()
      .single();

    if (error) throw error;

    // --- Sync with payments table ---
    if (student_id) {
      const dbStatus = fee_paid ? 'COMPLETED' : 'PENDING';
      await req.supabase!
        .from('payments')
        .insert([{
          student_id,
          amount: fee_amount,
          status: dbStatus,
          due_date: fee_due_date,
          reference_id: `ENROLL_${data.id}`,
          notes: `Enrollment payment for program: ${program}`,
          academy_id: req.academyId,
          payment_date: fee_paid ? new Date().toISOString() : null
        }]);

      if (fee_paid) {
        const nextDueDate = calculateNextDueDate(fee_due_date, billing_mode);
        // Reset enrollment to next unpaid cycle
        await req.supabase!
          .from('student_enrollments')
          .update({
            fee_paid: false,
            fee_paid_at: null,
            fee_due_date: nextDueDate,
            updated_at: new Date().toISOString()
          })
          .match({ id: data.id, academy_id: req.academyId });

        // Insert new pending payment record for next cycle
        await req.supabase!
          .from('payments')
          .insert([{
            student_id,
            amount: fee_amount,
            status: 'PENDING',
            due_date: nextDueDate,
            reference_id: `ENROLL_${data.id}_RECURR`,
            notes: `Recurring payment for program: ${program}`,
            academy_id: req.academyId,
            payment_date: null
          }]);
      }
    }

    sendSuccess(res, data, 'Enrollment created successfully', 201);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

adminRouter.put('/enrollments/:id', requireAuth, requireRole('COACH'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { 
      student_name, mobile, email, program, fee_amount, fee_due_date, fee_paid,
      student_id, level, branch_id, coach_id, enrolling_person, billing_mode
    } = req.body;

    // Fetch old enrollment to detect status transition
    const { data: oldEnrollment } = await req.supabase!
      .from('student_enrollments')
      .select('*')
      .match({ id, academy_id: req.academyId })
      .single();

    const updateData: any = {
      student_name,
      mobile,
      email: email || null,
      program,
      fee_amount,
      fee_due_date,
      fee_paid,
      student_id: student_id || null,
      level: level || null,
      branch_id: branch_id || null,
      coach_id: coach_id || null,
      enrolling_person: enrolling_person || null,
      billing_mode: billing_mode || null,
      updated_at: new Date().toISOString()
    };

    if (fee_paid !== undefined) {
      updateData.fee_paid_at = fee_paid ? new Date().toISOString() : null;
    }

    const activeStudentId = student_id || oldEnrollment?.student_id;

    if (activeStudentId) {
      // Transition from unpaid to paid
      if (fee_paid && (!oldEnrollment || !oldEnrollment.fee_paid)) {
        // Complete current pending payment
        await req.supabase!
          .from('payments')
          .update({
            status: 'COMPLETED',
            payment_date: new Date().toISOString(),
            amount: fee_amount !== undefined ? fee_amount : oldEnrollment.fee_amount,
            due_date: fee_due_date !== undefined ? fee_due_date : oldEnrollment.fee_due_date
          })
          .match({ academy_id: req.academyId, student_id: activeStudentId, status: 'PENDING' })
          .like('reference_id', `ENROLL_${id}%`);

        // Calculate next cycle due date
        const finalDueDate = fee_due_date !== undefined ? fee_due_date : oldEnrollment.fee_due_date;
        const finalBillingMode = billing_mode !== undefined ? billing_mode : oldEnrollment.billing_mode;
        const nextDueDate = calculateNextDueDate(finalDueDate, finalBillingMode);

        updateData.fee_paid = false;
        updateData.fee_paid_at = null;
        updateData.fee_due_date = nextDueDate;

        // Insert new PENDING payment record for next cycle
        await req.supabase!
          .from('payments')
          .insert([{
            student_id: activeStudentId,
            amount: fee_amount !== undefined ? fee_amount : oldEnrollment.fee_amount,
            status: 'PENDING',
            due_date: nextDueDate,
            reference_id: `ENROLL_${id}_RECURR`,
            notes: `Recurring payment for program: ${program || oldEnrollment.program}`,
            academy_id: req.academyId,
            payment_date: null
          }]);
      } else if (!fee_paid) {
        // Just sync fee_amount or fee_due_date modifications to pending transaction
        const syncData: any = {};
        if (fee_amount !== undefined) syncData.amount = fee_amount;
        if (fee_due_date !== undefined) syncData.due_date = fee_due_date;

        if (Object.keys(syncData).length > 0) {
          await req.supabase!
            .from('payments')
            .update(syncData)
            .match({ academy_id: req.academyId, student_id: activeStudentId, status: 'PENDING' })
            .like('reference_id', `ENROLL_${id}%`);
        }
      }
    }

    const { data, error } = await req.supabase!
      .from('student_enrollments')
      .update(updateData)
      .match({ id, academy_id: req.academyId })
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Enrollment updated successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// DELETE Enrollment
adminRouter.delete('/enrollments/:id', requireAuth, requireRole('COACH'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Delete any pending payments associated with this enrollment
    await req.supabase!
      .from('payments')
      .delete()
      .match({ academy_id: req.academyId, status: 'PENDING' })
      .like('reference_id', `ENROLL_${id}%`);

    const { error } = await req.supabase!
      .from('student_enrollments')
      .delete()
      .match({ id, academy_id: req.academyId });

    if (error) throw error;
    sendSuccess(res, null, 'Enrollment deleted successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// GET Reminder Logs
adminRouter.get('/logs', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { data, error } = await req.supabase!
      .from('fee_reminder_logs')
      .select('*')
      .eq('academy_id', req.academyId)
      .order('sent_at', { ascending: false });

    if (error) throw error;
    sendSuccess(res, data, 'Logs retrieved successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// GET Stats
adminRouter.get('/stats', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const todayISTStart = `${today}T00:00:00+05:30`;

    // 1. Total reminders sent today (status = 'sent')
    const { count: sentToday } = await req.supabase!
      .from('fee_reminder_logs')
      .select('*', { count: 'exact', head: true })
      .eq('academy_id', req.academyId)
      .eq('status', 'sent')
      .gte('sent_at', todayISTStart);

    // 2. Failed reminders (status = 'failed')
    const { count: failed } = await req.supabase!
      .from('fee_reminder_logs')
      .select('*', { count: 'exact', head: true })
      .eq('academy_id', req.academyId)
      .eq('status', 'failed');

    // 3. Students with overdue fees (fee_paid = false and fee_due_date < today)
    const { count: overdue } = await req.supabase!
      .from('student_enrollments')
      .select('*', { count: 'exact', head: true })
      .eq('academy_id', req.academyId)
      .eq('fee_paid', false)
      .lt('fee_due_date', today);

    // 4. Students with fees due this week (fee_paid = false and fee_due_date between today and today + 7 days)
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const nextWeekStr = nextWeek.toISOString().split('T')[0];

    const { count: dueThisWeek } = await req.supabase!
      .from('student_enrollments')
      .select('*', { count: 'exact', head: true })
      .eq('academy_id', req.academyId)
      .eq('fee_paid', false)
      .gte('fee_due_date', today)
      .lte('fee_due_date', nextWeekStr);

    sendSuccess(res, {
      sentToday: sentToday || 0,
      failed: failed || 0,
      overdue: overdue || 0,
      dueThisWeek: dueThisWeek || 0
    }, 'Stats retrieved successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// POST Manual Trigger
adminRouter.post('/trigger', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { enrollmentId, reminderType } = req.body;
    if (!enrollmentId || !reminderType) {
      return sendError(res, 'Missing required fields', 400);
    }

    const { data: student, error } = await req.supabase!
      .from('student_enrollments')
      .select('*')
      .match({ id: enrollmentId, academy_id: req.academyId })
      .single();

    if (error || !student) {
      return sendError(res, 'Student enrollment not found', 404);
    }

    const templateName = {
      '7_days': process.env.WHATSAPP_TEMPLATE_REMINDER_7D,
      '3_days': process.env.WHATSAPP_TEMPLATE_REMINDER_3D,
      'due_today': process.env.WHATSAPP_TEMPLATE_REMINDER_DUE,
      'overdue': process.env.WHATSAPP_TEMPLATE_REMINDER_OD,
    }[reminderType as '7_days' | '3_days' | 'due_today' | 'overdue'];

    if (!templateName) {
      return sendError(res, `Template environment variable missing for type: ${reminderType}`, 400);
    }

    const parameters = buildParameters(reminderType as any, student);

    let status: 'sent' | 'failed' = 'sent';
    let messageId = '';
    let errorMsg = '';

    try {
      const result = await sendWhatsAppTemplate(
        student.mobile,
        templateName,
        'en',
        [{ type: 'body', parameters }]
      );

      if (result.success) {
        messageId = result.messageId || '';
      } else {
        status = 'failed';
        errorMsg = result.error || 'WhatsApp call failed';
      }
    } catch (err: any) {
      status = 'failed';
      errorMsg = err.message;
    }

    const { data: log, error: logError } = await req.supabase!
      .from('fee_reminder_logs')
      .insert({
        academy_id: req.academyId,
        enrollment_id: student.id,
        student_name: student.student_name,
        mobile: student.mobile,
        reminder_type: reminderType,
        whatsapp_message_id: messageId || null,
        status,
        error_message: errorMsg || null
      })
      .select()
      .single();

    if (logError) {
      console.error('[Manual Trigger] Log write failed:', logError.message);
    }

    if (log) {
      const logWithDetails = {
        ...log,
        program: student.program,
        fee_amount: student.fee_amount,
        fee_due_date: student.fee_due_date
      };
      appendReminderLogToSheet(logWithDetails).catch(console.error);
    }

    if (status === 'failed') {
      return sendError(res, errorMsg || 'Failed to send WhatsApp message', 500);
    }

    sendSuccess(res, log, 'Manual reminder sent successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default { cronRouter, adminRouter };
