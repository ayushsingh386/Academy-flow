import { Router, Request, Response } from 'express';
import Stripe from 'stripe';
import { supabase as supabaseAdmin } from '../config/supabase';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

// Lazily initialize Stripe so a missing key doesn't crash the server at startup
const STRIPE_KEY = process.env.STRIPE_SECRET_KEY || '';
let stripe: any = null;
if (STRIPE_KEY) {
  try {
    stripe = new Stripe(STRIPE_KEY);
  } catch (e) {
    console.warn('[Stripe] Failed to initialize Stripe client:', e instanceof Error ? e.message : e);
  }
} else {
  console.warn('[Stripe] STRIPE_SECRET_KEY not set — Stripe features will be disabled.');
}

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

/**
 * POST /stripe/checkout
 * Creates a Stripe Checkout Session for a payment record
 * Returns { url: "https://checkout.stripe.com/..." }
 */
router.post('/checkout', requireAuth, async (req: AuthRequest, res: Response) => {
  const { payment_id } = req.body as { payment_id: string };
  const { academyId } = req;

  if (!payment_id) {
    return sendError(res, 'payment_id is required', 400);
  }

  if (!stripe) {
    return sendError(res, 'Stripe is not configured on this server. Please add STRIPE_SECRET_KEY to backend .env', 503);
  }

  const stripeClient = stripe;
  try {
    // Verify the payment exists and belongs to this academy
    const { data: payment, error: paymentErr } = await req.supabase!
      .from('payments')
      .select('*, students(name)')
      .match({ id: payment_id, academy_id: academyId })
      .single();

    if (paymentErr || !payment) {
      return sendError(res, 'Payment not found or access denied', 404);
    }
    if (payment.status === 'COMPLETED') {
      return sendError(res, 'This payment has already been completed', 400);
    }

    const studentName = (payment.students as { name: string } | null)?.name || 'Student';
    const amountInPaise = Math.round(Number(payment.amount) * 100);

    if (amountInPaise < 50) {
      return sendError(res, 'Amount is too small for Stripe processing (minimum ₹0.50)', 400);
    }

    // Create Stripe Checkout Session
    const session = await stripeClient.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      currency: 'inr',
      line_items: [
        {
          price_data: {
            currency: 'inr',
            unit_amount: amountInPaise,
            product_data: {
              name: `Chess Academy Fee — ${studentName}`,
              description: `Payment due: ${new Date(payment.due_date).toLocaleDateString('en-IN')}`,
            },
          },
          quantity: 1,
        },
      ],
      metadata: {
        payment_id,
        academy_id: academyId || '',
        student_name: studentName,
      },
      success_url: `${FRONTEND_URL}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${FRONTEND_URL}/payments`,
    });

    // Save Stripe session info to DB so webhook can match it back
    await req.supabase!
      .from('payments')
      .update({
        stripe_session_id: session.id,
        stripe_payment_url: session.url,
      })
      .eq('id', payment_id);

    sendSuccess(res, { url: session.url, sessionId: session.id }, 'Stripe Checkout session created');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create Stripe session';
    console.error('[Stripe Checkout Error]', message);
    sendError(res, message, 500);
  }
});

/**
 * POST /stripe/webhook
 * Stripe sends events here after payment completion.
 * IMPORTANT: This route uses raw body (configured in index.ts) + signature verification.
 */
router.post('/webhook', async (req: Request, res: Response) => {
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';

  if (!webhookSecret) {
    console.error('[Stripe Webhook] STRIPE_WEBHOOK_SECRET is not set');
    return res.status(500).json({ error: 'Webhook secret not configured' });
  }

  if (!sig) {
    return res.status(400).json({ error: 'Missing stripe-signature header' });
  }

  if (!stripe) {
    return res.status(503).json({ error: 'Stripe not configured' });
  }

  const stripeClient = stripe;
  let event: ReturnType<typeof stripeClient.webhooks.constructEvent>;
  try {
    // req.body is a Buffer here (raw body middleware) — required for signature verification
    event = stripeClient.webhooks.constructEvent(req.body as Buffer, Array.isArray(sig) ? sig[0] : sig, webhookSecret);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Webhook signature verification failed';
    console.error('[Stripe Webhook] Signature error:', message);
    return res.status(400).json({ error: `Webhook Error: ${message}` });
  }

  // Handle the checkout.session.completed event
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const paymentIntentId = typeof session.payment_intent === 'string'
      ? session.payment_intent
      : null;

    const paymentId = session.metadata?.payment_id;
    const academyId = session.metadata?.academy_id;

    if (paymentId && academyId) {
      try {
        const { error } = await supabaseAdmin
          .from('payments')
          .update({
            status: 'COMPLETED',
            payment_date: new Date().toISOString(),
            reference_id: paymentIntentId || session.id,
          })
          .match({ id: paymentId, academy_id: academyId });

        if (error) {
          console.error('[Stripe Webhook] DB update error:', error.message);
        } else {
          console.log(`[Stripe Webhook] Payment ${paymentId} marked as COMPLETED`);
        }
      } catch (dbErr: unknown) {
        console.error('[Stripe Webhook] Unexpected DB error:', dbErr instanceof Error ? dbErr.message : dbErr);
      }
    }
  }

  // Always respond 200 to Stripe to acknowledge receipt
  res.status(200).json({ received: true });
});

/**
 * GET /stripe/session/:sessionId
 * Check the status of a Stripe Checkout Session (for PaymentSuccessPage)
 */
router.get('/session/:sessionId', requireAuth, async (req: AuthRequest, res: Response) => {
  const sessionId = req.params.sessionId;

  if (!stripe) {
    return sendError(res, 'Stripe is not configured on this server', 503);
  }

  const stripeClient = stripe;

  if (!sessionId || typeof sessionId !== 'string' || !sessionId.startsWith('cs_')) {
    return sendError(res, 'Invalid session ID format', 400);
  }

  try {
    const session = await stripeClient.checkout.sessions.retrieve(sessionId);

    sendSuccess(res, {
      sessionId: session.id,
      status: session.payment_status,
      customerEmail: session.customer_email,
      amountTotal: session.amount_total ? session.amount_total / 100 : null,
      currency: session.currency,
      metadata: session.metadata,
    }, 'Session retrieved');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve session';
    sendError(res, message, 500);
  }
});

/**
 * POST /stripe/portal
 * Creates a Stripe Billing Portal session for the academy owner
 */
router.post('/portal', requireAuth, async (req: AuthRequest, res: Response) => {
  const { academyId } = req;

  if (!stripe) {
    return sendError(res, 'Stripe is not configured on this server. Please contact support.', 503);
  }

  const stripeClient = stripe;

  try {
    // 1. Fetch academy to check for existing customer ID
    const { data: academy, error: academyErr } = await req.supabase!
      .from('academies')
      .select('academy_name, stripe_customer_id, email')
      .eq('id', academyId)
      .single();

    if (academyErr || !academy) {
      return sendError(res, 'Academy not found or unauthorized', 404);
    }

    let customerId = academy.stripe_customer_id;

    // 2. If no customer ID exists, we should ideally have one from a previous subscription.
    // If they are on a trial or manual plan, we might need to create one.
    if (!customerId) {
      // For safety, let's try to find by email first to avoid duplicates
      const customers = await stripeClient.customers.list({
        email: academy.email || undefined,
        limit: 1
      });

      if (customers.data.length > 0) {
        customerId = customers.data[0].id;
      } else {
        // Create new customer
        const customer = await stripeClient.customers.create({
          name: academy.academy_name || 'Academy Owner',
          email: academy.email || undefined,
          metadata: { academy_id: academyId }
        });
        customerId = customer.id;
      }

      // Update academy record with the new customer ID
      await req.supabase!
        .from('academies')
        .update({ stripe_customer_id: customerId })
        .eq('id', academyId);
    }

    // 3. Create Portal Session
    const session = await stripeClient.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${FRONTEND_URL}/settings?tab=billing`,
    });

    sendSuccess(res, { url: session.url }, 'Billing portal session created');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to open billing portal';
    console.error('[Stripe Portal Error]', message);
    sendError(res, message, 500);
  }
});

export default router;

