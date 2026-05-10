import express, { Response } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import { sendSuccess, sendError } from '../utils/response';
import { triggerPaymentReminderWhatsApp, triggerInvoiceWhatsApp } from '../utils/whatsapp';

const router = express.Router();

/**
 * @desc    Create a new payment record
 * @access  Private
 */
router.post('/', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { student_id, amount, status, due_date, reference_id } = req.body;
    const { academyId } = req;

    // Validation
    if (!student_id || !amount || !due_date) {
      return sendError(res, 'Missing required fields: student_id, amount, due_date', 400);
    }

    const parsedAmount = Number(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0 || parsedAmount > 1_000_000) {
      return sendError(res, 'Amount must be a positive number not exceeding 10,00,000', 400);
    }

    const parsedDate = new Date(due_date);
    if (isNaN(parsedDate.getTime())) {
      return sendError(res, 'Invalid due_date format', 400);
    }

    if (reference_id && (typeof reference_id !== 'string' || reference_id.length > 100)) {
      return sendError(res, 'Reference ID must be a string under 100 characters', 400);
    }

    const ALLOWED_STATUSES = ['pending', 'paid', 'overdue'];
    if (status && !ALLOWED_STATUSES.includes(status?.toLowerCase())) {
      return sendError(res, 'Invalid status value', 400);
    }

    // Map status from user friendly to DB Enum
    const statusMap: any = {
       'pending': 'PENDING',
       'paid': 'COMPLETED',
       'overdue': 'OVERDUE'
    };
    const dbStatus = statusMap[status?.toLowerCase()] || 'PENDING';

    const { data, error } = await req.supabase!
      .from('payments')
      .insert([
        { 
          student_id, 
          amount, 
          status: dbStatus, 
          due_date, 
          reference_id,
          academy_id: academyId,
          payment_date: dbStatus === 'COMPLETED' ? new Date().toISOString() : null
        }
      ])
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Payment created successfully', 201);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

/**
 * @desc    Get payments for a student
 * @access  Private
 */
router.get('/student/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id: student_id } = req.params;
    const { academyId } = req;

    const { data, error } = await req.supabase!
      .from('payments')
      .select('*')
      .match({ student_id, academy_id: academyId })
      .order('due_date', { ascending: false });

    if (error) throw error;
    sendSuccess(res, data, 'Student payments retrieved successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

/**
 * @desc    Update payment status
 * @access  Private
 */
router.patch('/:id/status', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status, reference_id } = req.body;
    const { academyId } = req;

    if (!status) return sendError(res, 'Status is required', 400);

    const dbStatus = (status === 'PAID' || status === 'paid') ? 'COMPLETED' : status.toUpperCase();
    const updates: any = { 
      status: dbStatus,
      updated_at: new Date().toISOString()
    };
    
    if (dbStatus === 'COMPLETED') {
      updates.payment_date = new Date().toISOString();
      if (reference_id) updates.reference_id = reference_id;
    }

    const { data, error } = await req.supabase!
      .from('payments')
      .update(updates)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Payment not found or access denied', 404);

    sendSuccess(res, data, 'Payment status updated successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

/**
 * @desc    Get all payments
 * @access  Private
 */
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    if (!academyId) return sendError(res, "Academy context is missing", 400);

    const { data, error } = await req.supabase!
      .from('payments')
      .select('*, students(name)')
      .eq('academy_id', academyId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    sendSuccess(res, data, 'All payments retrieved successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

/**
 * @desc    Auto-generate invoice based on session attendance
 * @access  Private
 */
router.post('/auto-generate', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { student_id, month } = req.body; // month: YYYY-MM
    const { academyId } = req;
    const SWIPE_API_KEY = process.env.SWIPE_API_KEY;

    if (!student_id || !month) {
      return sendError(res, 'student_id and month (YYYY-MM) are required', 400);
    }

    // 1. Fetch student for session rate and parent info
    const { data: student, error: stErr } = await req.supabase!
      .from('students')
      .select('name, parent_name, phone, session_rate')
      .match({ id: student_id, academy_id: academyId })
      .single();

    if (stErr || !student) return sendError(res, 'Student not found', 404);

    const rate = student.session_rate || 0;
    if (rate <= 0) return sendError(res, 'Student has no session rate configured. Please set a rate in student profile first.', 400);

    // 2. Count PRESENT attendance for this month
    const parts = month.split('-');
    const year = parseInt(parts[0]);
    const m = parseInt(parts[1]);
    const lastDay = new Date(year, m, 0).getDate();
    
    const { count, error: countErr } = await req.supabase!
      .from('attendance')
      .select('id', { count: 'exact', head: true })
      .match({ student_id, academy_id: academyId, status: 'PRESENT' })
      .gte('date', `${month}-01`)
      .lte('date', `${month}-${lastDay}`);

    if (countErr) throw countErr;
    const sessionCount = count || 0;

    if (sessionCount === 0) {
      return sendError(res, `No completed sessions found for ${student.name} in ${month}.`, 400);
    }

    const totalAmount = sessionCount * rate;
    let invoiceUrl = '';

    // 3. Create Swipe Invoice
    if (SWIPE_API_KEY) {
      try {
        const response = await fetch('https://app.getswipe.in/api/partner/v2/doc', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${SWIPE_API_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                doc_type: 'invoice',
                date: new Date().toISOString().split('T')[0],
                due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                customer_id: student_id, 
                customer_name: student.parent_name,
                customer_phone: student.phone,
                items: [{
                    item_name: `Chess Sessions - ${student.name} (${month})`,
                    quantity: sessionCount,
                    price: rate,
                    tax_rate: 0
                }],
                notes: `Automated billing for sessions completed in ${month}.`
            })
        });

        const swipeData = await response.json();
        if (swipeData && swipeData.success && swipeData.data && swipeData.data.invoice_url) {
            invoiceUrl = swipeData.data.invoice_url;
        } else {
            console.error('[Swipe API Error Response]', swipeData);
            throw new Error('Failed to generate Swipe invoice link.');
        }
      } catch (err: any) {
        return sendError(res, `Swipe Integration Error: ${err.message}`, 500);
      }
    } else {
      return sendError(res, 'Swipe API is not configured. Please add SWIPE_API_KEY to environment variables.', 500);
    }

    // 4. Save Payment Record
    const { data: payment, error: payErr } = await req.supabase!
      .from('payments')
      .insert([{
        student_id,
        academy_id: academyId,
        amount: totalAmount,
        status: 'PENDING',
        due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        invoice_url: invoiceUrl,
        session_count: sessionCount,
        reference_id: `AUTO-${month}`
      }])
      .select()
      .single();

    if (payErr) throw payErr;

    // 5. Trigger WhatsApp
    await triggerInvoiceWhatsApp(payment.id);

    sendSuccess(res, { payment, sessionCount, totalAmount }, 'Invoice generated and sent to WhatsApp successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

/**
 * @desc    Manual Payment Reminder Trigger
 * @access  Private
 */
router.post('/:id/remind', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;

    if (!id) return sendError(res, 'Payment ID is required', 400);

    // Verify ownership and existence
    const { data: payment, error } = await req.supabase!
      .from('payments')
      .select('id, academy_id')
      .match({ id, academy_id: academyId })
      .single();

    if (error || !payment) {
        return sendError(res, 'Payment not found or access denied', 404);
    }

    // Trigger WhatsApp (Async)
    await triggerPaymentReminderWhatsApp(payment.id);

    sendSuccess(res, null, 'Payment reminder sent successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

/**
 * @desc    Delete a payment record
 * @access  Private (Admin)
 */
router.delete('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;

    const { error } = await req.supabase!
      .from('payments')
      .delete()
      .match({ id, academy_id: academyId });

    if (error) throw error;

    sendSuccess(res, null, 'Payment record deleted successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;
