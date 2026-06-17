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
    const { student_id, amount, status, due_date, reference_id, notes } = req.body;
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

    if (notes && typeof notes !== 'string') {
      return sendError(res, 'Notes must be a string', 400);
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
          notes: notes || null,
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
 * @desc    Update unpaid payment details
 * @access  Private (Admin only)
 */
router.put('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { amount, due_date, notes, status, student_id, reference_id } = req.body;

    // 1. Fetch current payment details
    const { data: currentPayment, error: fetchErr } = await req.supabase!
      .from('payments')
      .select('status, academy_id')
      .match({ id, academy_id: academyId })
      .single();

    if (fetchErr || !currentPayment) {
      return sendError(res, 'Payment record not found or access denied', 404);
    }

    // 2. Prevent editing if status is PAID/COMPLETED
    if (currentPayment.status === 'COMPLETED' || currentPayment.status === 'PAID') {
      return sendError(res, 'Paid payment records cannot be edited.', 400);
    }

    // 3. Build updates object
    const updates: any = { updated_at: new Date().toISOString() };
    if (amount !== undefined) {
      const parsedAmount = Number(amount);
      if (isNaN(parsedAmount) || parsedAmount <= 0) {
        return sendError(res, 'Amount must be a positive number', 400);
      }
      updates.amount = parsedAmount;
    }
    if (due_date !== undefined) {
      const parsedDate = new Date(due_date);
      if (isNaN(parsedDate.getTime())) {
        return sendError(res, 'Invalid due date format', 400);
      }
      updates.due_date = due_date;
    }
    if (notes !== undefined) {
      if (notes !== null && notes !== '') {
        if (typeof notes !== 'string') {
          return sendError(res, 'Notes must be a string', 400);
        }
        updates.notes = notes.trim();
      } else {
        updates.notes = null;
      }
    }
    
    if (student_id !== undefined) {
      if (!student_id) {
        return sendError(res, 'Student ID is required when provided', 400);
      }
      // Check if student exists in this academy
      const { data: student, error: stErr } = await req.supabase!
        .from('students')
        .select('id')
        .match({ id: student_id, academy_id: academyId })
        .maybeSingle();

      if (stErr || !student) {
        return sendError(res, 'Student not found or access denied', 400);
      }
      updates.student_id = student_id;
    }

    if (reference_id !== undefined) {
      if (reference_id !== null && reference_id !== '') {
        if (typeof reference_id !== 'string' || reference_id.length > 100) {
          return sendError(res, 'Reference ID must be under 100 characters', 400);
        }
        updates.reference_id = reference_id.trim();
      } else {
        updates.reference_id = null;
      }
    }
    
    if (status !== undefined) {
      const dbStatus = (status === 'PAID' || status === 'paid') ? 'COMPLETED' : status.toUpperCase();
      if (dbStatus === 'COMPLETED') {
        return sendError(res, 'Cannot change status to COMPLETED via edit details. Please mark as paid instead.', 400);
      }
      updates.status = dbStatus;
    }

    // 4. Perform update
    const { data, error: updateErr } = await req.supabase!
      .from('payments')
      .update(updates)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (updateErr) throw updateErr;

    sendSuccess(res, data, 'Payment record updated successfully');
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
    
    // Fetch Academy Gateway settings
    const { data: academyData } = await req.supabase!
      .from('academies')
      .select('swipe_api_key, razorpay_key_id, razorpay_key_secret, payment_gateway_preference')
      .eq('id', academyId)
      .single();

    const gatewayPref = academyData?.payment_gateway_preference || 'SWIPE';
    const SWIPE_API_KEY = academyData?.swipe_api_key || process.env.SWIPE_API_KEY;
    const RAZORPAY_KEY_ID = academyData?.razorpay_key_id || process.env.RAZORPAY_KEY_ID;
    const RAZORPAY_KEY_SECRET = academyData?.razorpay_key_secret || process.env.RAZORPAY_KEY_SECRET;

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

    // 3. Create Invoice Link
    if (gatewayPref === 'RAZORPAY') {
      if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
        return sendError(res, 'Razorpay API keys are not configured for this academy.', 500);
      }
      try {
        const authHeader = 'Basic ' + Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
        const response = await fetch('https://api.razorpay.com/v1/invoices', {
          method: 'POST',
          headers: {
            'Authorization': authHeader,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            type: 'link',
            amount: totalAmount * 100, // in paise
            currency: 'INR',
            description: `Chess Sessions - ${student.name} (${month})`,
            customer: {
              name: student.parent_name || student.name,
              contact: student.phone
            },
            notes: {
              academy_id: academyId
            },
            sms_notify: 1,
            email_notify: 1
          })
        });
        
        const razorpayData = await response.json();
        if (razorpayData && razorpayData.short_url) {
          invoiceUrl = razorpayData.short_url;
        } else {
          console.error('[Razorpay API Error Response]', razorpayData);
          throw new Error('Failed to generate Razorpay invoice link.');
        }
      } catch (err: any) {
        return sendError(res, `Razorpay Integration Error: ${err.message}`, 500);
      }
    } else {
      if (!SWIPE_API_KEY) {
        return sendError(res, 'Swipe API is not configured for this academy.', 500);
      }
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
                customer_name: student.parent_name || student.name,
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
 * @desc    Manual Trigger to send reminders to all pending/overdue payments
 * @access  Private (Admin only)
 */
router.post('/remind-all', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;

    // Fetch all pending and overdue payments for this academy
    const { data: payments, error } = await req.supabase!
      .from('payments')
      .select('id')
      .eq('academy_id', academyId)
      .in('status', ['PENDING', 'OVERDUE']);

    if (error) throw error;
    if (!payments || payments.length === 0) {
      return sendSuccess(res, null, 'No pending payments to remind');
    }

    // Trigger reminders
    const reminderPromises = payments.map(p => triggerPaymentReminderWhatsApp(p.id));
    await Promise.allSettled(reminderPromises);

    sendSuccess(res, null, `Payment reminders triggered for ${payments.length} student(s) successfully`);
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
