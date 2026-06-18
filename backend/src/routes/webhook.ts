import crypto from 'crypto';
import express, { Request, Response } from 'express';
import { supabase } from '../config/supabase';
import { triggerNewLeadWhatsApp } from '../utils/whatsapp';
import { AutomationService } from '../services/automation-service';

const router = express.Router();

/**
 * Helper to match and mark a student's oldest pending payment as paid based on contact number, scoped by academy_id
 */
async function markLatestPendingPaymentAsPaidByPhone(phone: string, academyId: string, referenceId?: string): Promise<boolean> {
  if (!phone || !academyId) return false;

  // Clean phone number (keep last 10 digits)
  let cleaned = phone.replace(/[\s\-+()]/g, '');
  if (cleaned.length > 10) {
    cleaned = cleaned.slice(-10);
  }

  // Find students whose phone number or contact number ends with the same 10 digits, scoped by academy_id
  const { data: students, error: studentError } = await supabase
    .from('students')
    .select('id, name')
    .eq('academy_id', academyId)
    .or(`phone.like.%${cleaned},contact_number.like.%${cleaned}`);

  if (studentError || !students || students.length === 0) {
    console.warn(`[Webhook Phone Match] No student found with phone suffix: ${cleaned} in academy ${academyId}`);
    return false;
  }

  const studentIds = students.map(s => s.id);

  // Find the oldest pending or overdue payment for these student IDs, scoped by academy_id
  const { data: oldestPayment, error: paymentError } = await supabase
    .from('payments')
    .select('id, amount, status')
    .in('student_id', studentIds)
    .eq('academy_id', academyId)
    .in('status', ['PENDING', 'OVERDUE'])
    .order('due_date', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (paymentError || !oldestPayment) {
    console.warn(`[Webhook Phone Match] No pending/overdue payments found for student IDs: ${studentIds} in academy ${academyId}`);
    return false;
  }

  // Mark this payment as COMPLETED, scoped by academy_id
  const { error: updateError } = await supabase
    .from('payments')
    .update({
      status: 'COMPLETED',
      payment_date: new Date().toISOString(),
      reference_id: referenceId || 'WEBHOOK-AUTO-PHONE'
    })
    .eq('id', oldestPayment.id)
    .eq('academy_id', academyId);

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
    // 1. Swipe webhook secret verification
    const swipeSecret = req.headers['x-webhook-secret'] || req.headers['authorization'];
    const expectedSwipeSecret = process.env.SWIPE_WEBHOOK_SECRET;
    if (expectedSwipeSecret) {
      if (!swipeSecret || swipeSecret !== expectedSwipeSecret) {
        res.status(401).json({ error: 'Unauthorized: Invalid Swipe webhook secret' });
        return;
      }
    }

    const payload = req.body;
    
    const invoiceId = payload?.invoice_id || payload?.data?.id;
    const paymentStatus = payload?.status || payload?.data?.status;
    const customerPhone = payload?.customer?.phone || payload?.data?.customer?.phone;
    const academyId = payload?.customer_id || payload?.data?.customer_id;

    if (!invoiceId && !customerPhone) {
      res.status(400).json({ error: 'Missing invoice ID or customer phone' });
      return;
    }

    if (!academyId) {
      res.status(400).json({ error: 'Missing academy_id context' });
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
          .eq('academy_id', academyId)
          .single();

        if (payment && payment.status !== 'COMPLETED') {
          const { error: updateError } = await supabase
            .from('payments')
            .update({ 
              status: 'COMPLETED',
              payment_date: new Date().toISOString(),
              reference_id: invoiceId
            })
            .eq('id', payment.id)
            .eq('academy_id', academyId);

          if (updateError) throw updateError;
          console.log(`[Swipe Webhook] Payment ${payment.id} marked as PAID via Invoice ID.`);
          res.status(200).json({ received: true });
          return;
        }
      }

      // 2. Fallback to phone number matching
      if (customerPhone) {
        const matched = await markLatestPendingPaymentAsPaidByPhone(customerPhone, academyId, invoiceId);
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
    // 1. Razorpay webhook signature verification
    const signature = req.headers['x-razorpay-signature'] as string;
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (secret) {
      if (!signature) {
        res.status(400).json({ error: 'Missing Razorpay signature' });
        return;
      }
      const shasum = crypto.createHmac('sha256', secret);
      shasum.update(req.body as Buffer);
      const digest = shasum.digest('hex');
      if (digest !== signature) {
        res.status(401).json({ error: 'Invalid Razorpay signature' });
        return;
      }
    }

    let payload;
    try {
      payload = JSON.parse(req.body.toString('utf8'));
    } catch (e) {
      // In case the body isn't a Buffer or isn't valid JSON
      payload = req.body;
    }
    const event = payload?.event;

    if (event === 'payment.captured' || event === 'invoice.paid' || event === 'payment.link.paid') {
      const paymentEntity = payload?.payload?.payment?.entity;
      const invoiceEntity = payload?.payload?.invoice?.entity || payload?.payload?.payment_link?.entity;

      const referenceId = paymentEntity?.id || invoiceEntity?.id;
      const contactPhone = paymentEntity?.contact || invoiceEntity?.customer?.contact || invoiceEntity?.customer_details?.contact;
      const invoiceId = invoiceEntity?.id;
      const academyId = paymentEntity?.notes?.academy_id || invoiceEntity?.notes?.academy_id;

      if (!academyId) {
        res.status(400).json({ error: 'Missing academy_id context in Razorpay notes' });
        return;
      }

      // 1. Try matching by Invoice ID
      if (invoiceId) {
        const { data: payment } = await supabase
          .from('payments')
          .select('id, status')
          .eq('reference_id', invoiceId)
          .eq('academy_id', academyId)
          .single();

        if (payment && payment.status !== 'COMPLETED') {
          await supabase
            .from('payments')
            .update({
              status: 'COMPLETED',
              payment_date: new Date().toISOString(),
              reference_id: referenceId || invoiceId
            })
            .eq('id', payment.id)
            .eq('academy_id', academyId);

          console.log(`[Razorpay Webhook] Payment ${payment.id} marked as PAID via Invoice/Link ID.`);
          res.status(200).json({ received: true });
          return;
        }
      }

      // 2. Fallback to phone matching
      if (contactPhone) {
        const matched = await markLatestPendingPaymentAsPaidByPhone(contactPhone, academyId, referenceId);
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
    const expectedSecret = process.env.SHEETS_WEBHOOK_SECRET;
    
    if (!expectedSecret || secret !== expectedSecret) {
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
