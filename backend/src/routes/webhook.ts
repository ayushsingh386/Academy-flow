import express, { Request, Response } from 'express';
import { supabase } from '../config/supabase';
import { triggerNewLeadWhatsApp } from '../utils/whatsapp';
import { AutomationService } from '../services/automation-service';

const router = express.Router();

/**
 * Helper to match and mark a student's oldest pending payment as paid based on contact number
 */
async function markLatestPendingPaymentAsPaidByPhone(phone: string, referenceId?: string): Promise<boolean> {
  if (!phone) return false;

  // Clean phone number (keep last 10 digits)
  let cleaned = phone.replace(/[\s\-+()]/g, '');
  if (cleaned.length > 10) {
    cleaned = cleaned.slice(-10);
  }

  // Find students whose phone number or contact number ends with the same 10 digits
  const { data: students, error: studentError } = await supabase
    .from('students')
    .select('id, name')
    .or(`phone.like.%${cleaned},contact_number.like.%${cleaned}`);

  if (studentError || !students || students.length === 0) {
    console.warn(`[Webhook Phone Match] No student found with phone suffix: ${cleaned}`);
    return false;
  }

  const studentIds = students.map(s => s.id);

  // Find the oldest pending or overdue payment for these student IDs
  const { data: oldestPayment, error: paymentError } = await supabase
    .from('payments')
    .select('id, amount, status')
    .in('student_id', studentIds)
    .in('status', ['PENDING', 'OVERDUE'])
    .order('due_date', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (paymentError || !oldestPayment) {
    console.warn(`[Webhook Phone Match] No pending/overdue payments found for student IDs: ${studentIds}`);
    return false;
  }

  // Mark this payment as COMPLETED
  const { error: updateError } = await supabase
    .from('payments')
    .update({
      status: 'COMPLETED',
      payment_date: new Date().toISOString(),
      reference_id: referenceId || 'WEBHOOK-AUTO-PHONE'
    })
    .eq('id', oldestPayment.id);

  if (updateError) {
    console.error(`[Webhook Phone Match] Failed to update payment ${oldestPayment.id}:`, updateError.message);
    return false;
  }

  console.log(`[Webhook Phone Match] Payment ${oldestPayment.id} for student ${students[0].name} marked as PAID.`);
  return true;
}

/**
 * Swipe Webhook endpoint for payment confirmations
 * POST /webhook/swipe
 */
router.post('/swipe', async (req: Request, res: Response) => {
  try {
    const payload = req.body;
    
    const invoiceId = payload?.invoice_id || payload?.data?.id;
    const paymentStatus = payload?.status || payload?.data?.status;
    const customerPhone = payload?.customer?.phone || payload?.data?.customer?.phone;

    if (!invoiceId && !customerPhone) {
      res.status(400).json({ error: 'Missing invoice ID or customer phone' });
      return;
    }

    // Only process successful payments
    if (paymentStatus === 'paid' || paymentStatus === 'success') {
      // 1. Try matching by Invoice ID first
      if (invoiceId) {
        const { data: payment, error: findError } = await supabase
          .from('payments')
          .select('id, status')
          .eq('swipe_invoice_id', invoiceId)
          .single();

        if (payment && payment.status !== 'COMPLETED') {
          const { error: updateError } = await supabase
            .from('payments')
            .update({ 
              status: 'COMPLETED',
              payment_date: new Date().toISOString(),
              reference_id: invoiceId
            })
            .eq('id', payment.id);

          if (updateError) throw updateError;
          console.log(`[Swipe Webhook] Payment ${payment.id} marked as PAID via Invoice ID.`);
          res.status(200).json({ received: true });
          return;
        }
      }

      // 2. Fallback to phone number matching
      if (customerPhone) {
        const matched = await markLatestPendingPaymentAsPaidByPhone(customerPhone, invoiceId);
        if (matched) {
          res.status(200).json({ received: true });
          return;
        }
      }
    }

    res.status(200).json({ received: true });
  } catch (error: any) {
    console.error('[Swipe Webhook Error]', error.message);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * Razorpay Webhook endpoint
 * POST /webhook/razorpay
 */
router.post('/razorpay', async (req: Request, res: Response) => {
  try {
    const payload = req.body;
    const event = payload?.event;

    if (event === 'payment.captured' || event === 'invoice.paid' || event === 'payment.link.paid') {
      const paymentEntity = payload?.payload?.payment?.entity;
      const invoiceEntity = payload?.payload?.invoice?.entity || payload?.payload?.payment_link?.entity;

      const referenceId = paymentEntity?.id || invoiceEntity?.id;
      const contactPhone = paymentEntity?.contact || invoiceEntity?.customer?.contact || invoiceEntity?.customer_details?.contact;
      const invoiceId = invoiceEntity?.id;

      // 1. Try matching by Invoice ID
      if (invoiceId) {
        const { data: payment } = await supabase
          .from('payments')
          .select('id, status')
          .eq('reference_id', invoiceId)
          .single();

        if (payment && payment.status !== 'COMPLETED') {
          await supabase
            .from('payments')
            .update({
              status: 'COMPLETED',
              payment_date: new Date().toISOString(),
              reference_id: referenceId || invoiceId
            })
            .eq('id', payment.id);

          console.log(`[Razorpay Webhook] Payment ${payment.id} marked as PAID via Invoice/Link ID.`);
          res.status(200).json({ received: true });
          return;
        }
      }

      // 2. Fallback to phone matching
      if (contactPhone) {
        const matched = await markLatestPendingPaymentAsPaidByPhone(contactPhone, referenceId);
        if (matched) {
          res.status(200).json({ received: true });
          return;
        }
      }
    }

    res.status(200).json({ received: true });
  } catch (error: any) {
    console.error('[Razorpay Webhook Error]', error.message);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * Endpoint to insert leads from Google Sheets / Zapier / third-party integrations.
 * Authenticated via webhook secret in headers: x-webhook-secret
 * POST /webhook/leads
 */
router.post('/leads', async (req: Request, res: Response) => {
  try {
    const secret = req.headers['x-webhook-secret'];
    const expectedSecret = process.env.SHEETS_WEBHOOK_SECRET || 'supersecretwebhookkey';
    
    if (secret !== expectedSecret) {
      return res.status(401).json({ error: 'Unauthorized: Invalid webhook secret' });
    }

    const { 
      academy_id, student_name, parent_name, phone, 
      email, source, student_age, student_level, 
      country, timezone 
    } = req.body;

    if (!academy_id || !student_name || !parent_name || !phone) {
      return res.status(400).json({ error: 'academy_id, student_name, parent_name, and phone are required fields' });
    }

    let assignedCoachId = null;

    // Auto assignment logic
    try {
      const { data: staff, error: staffError } = await supabase
        .from('coaches')
        .select('id')
        .eq('academy_id', academy_id)
        .eq('is_frozen', false);

      if (!staffError && staff && staff.length > 0) {
        const { data: counts, error: countError } = await supabase
          .from('leads')
          .select('assigned_coach_id')
          .eq('academy_id', academy_id)
          .eq('lead_status', 'active');

        if (!countError && counts) {
          const coachCounts: Record<string, number> = {};
          staff.forEach(s => coachCounts[s.id] = 0);
          counts.forEach(l => {
            if (l.assigned_coach_id && coachCounts[l.assigned_coach_id] !== undefined) {
              coachCounts[l.assigned_coach_id]++;
            }
          });
          assignedCoachId = Object.entries(coachCounts).sort((a, b) => a[1] - b[1])[0][0];
        } else {
          assignedCoachId = staff[Math.floor(Math.random() * staff.length)].id;
        }
      }
    } catch (assignError) {
      console.error('[Webhook Auto Assignment Error]', assignError);
    }

    const age = (student_age !== undefined && student_age !== null && !isNaN(Number(student_age))) ? Number(student_age) : null;

    const { data: lead, error: insertError } = await supabase
      .from('leads')
      .insert([{
        academy_id,
        student_name,
        parent_name,
        phone: String(phone),
        email: email || '',
        source: source || 'Google Sheets',
        student_age: age,
        student_level: student_level || null,
        assigned_coach_id: assignedCoachId,
        country: country || 'India',
        timezone: timezone || 'Asia/Kolkata'
      }])
      .select()
      .single();

    if (insertError) throw insertError;

    // Trigger automations and WhatsApp messages
    try {
      const automationService = new AutomationService(supabase);
      await automationService.trigger(academy_id, 'lead_created', lead.id, {
        lead,
        description: `New lead created from webhook: ${source || 'Google Sheets'}`
      });
    } catch (autoErr: any) {
      console.error('[Webhook Lead Automation Error]', autoErr.message);
    }

    try {
      await triggerNewLeadWhatsApp(lead.id);
    } catch (waErr: any) {
      console.error('[Webhook Lead WhatsApp Error]', waErr.message);
    }

    res.status(201).json({ success: true, lead });
  } catch (err: any) {
    console.error('[Webhook Leads POST Error]', err.message);
    res.status(500).json({ error: err.message || 'Internal Server Error' });
  }
});

export default router;
