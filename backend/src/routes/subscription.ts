import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { PLAN_LIMITS, PlanName } from '../middleware/subscription';
import { sendSuccess, sendError } from '../utils/response';

import { z } from 'zod';
import { fromError } from 'zod-validation-error';

const router = Router();

// Validation Schemas
const UpgradeSchema = z.object({
  plan: z.enum(['FREE', 'STARTER', 'GROWTH']),
  payment_reference: z.string().optional(),
  billing_period: z.enum(['monthly', 'annual']).default('monthly')
});

/**
 * Standardizes error responses and prevents sensitive data leakage
 */
function handleRouteError(res: Response, err: unknown, context: string) {
  const message = err instanceof Error ? err.message : 'Internal Server Error';
  console.error(`[Subscription ${context}]`, message);
  
  // Scrutinize error to decide if it's safe for client
  const isSafe = err instanceof Error && !message.includes('supabase');
  sendError(res, isSafe ? message : `An error occurred while processing ${context.toLowerCase()}`, 500);
}

// GET /subscription/plans — returns all plan definitions
router.get('/plans', async (_req, res: Response) => {
  const plans = Object.entries(PLAN_LIMITS).map(([key, plan]) => ({
    id: key,
    ...plan,
    leads:    plan.leads    === Infinity ? 'Unlimited' : plan.leads,
    students: plan.students === Infinity ? 'Unlimited' : plan.students,
    coaches:  plan.coaches  === Infinity ? 'Unlimited' : plan.coaches,
  }));
  sendSuccess(res, plans, 'Plans fetched');
});

// GET /subscription/current — returns current plan + usage for this academy
router.get('/current', requireAuth, async (req: AuthRequest, res: Response) => {
  const { academyId } = req;
  try {
    const { data: academy, error } = await req.supabase!
      .from('academies')
      .select('subscription_plan, subscription_status, subscription_expires_at, whatsapp_sent_this_month')
      .eq('id', academyId)
      .single();

    if (error || !academy) return sendError(res, 'Academy not found', 404);

    const plan = (academy.subscription_plan || 'FREE') as PlanName;
    const planDef = PLAN_LIMITS[plan] || PLAN_LIMITS.FREE;

    // Get current usage counts
    const [
      { count: leadsCount },
      { count: studentsCount },
      { count: coachesCount },
    ] = await Promise.all([
      req.supabase!.from('leads').select('*', { count: 'exact', head: true }).eq('academy_id', academyId),
      req.supabase!.from('students').select('*', { count: 'exact', head: true }).eq('academy_id', academyId),
      req.supabase!.from('coaches').select('*', { count: 'exact', head: true }).eq('academy_id', academyId),
    ]);

    sendSuccess(res, {
      plan,
      planLabel: planDef.label,
      price_inr: planDef.price_inr,
      status: academy.subscription_status || 'active',
      expires_at: academy.subscription_expires_at,
      limits: {
        leads:    planDef.leads    === Infinity ? null : planDef.leads,
        students: planDef.students === Infinity ? null : planDef.students,
        coaches:  planDef.coaches  === Infinity ? null : planDef.coaches,
        whatsapp: planDef.whatsapp,
      },
      usage: {
        leads:    leadsCount    || 0,
        students: studentsCount || 0,
        coaches:  coachesCount  || 0,
        whatsapp: academy.whatsapp_sent_this_month || 0,
      },
      features: {
        lichess: planDef.lichess,
        ai: planDef.ai,
      },
    }, 'Subscription info fetched');
  } catch (err: unknown) {
    handleRouteError(res, err, 'GET_CURRENT');
  }
});

// POST /subscription/upgrade — manually set plan (later: webhook from Razorpay)
// Body: { plan: 'STARTER' | 'GROWTH', payment_reference?, billing_period? }
router.post('/upgrade', requireAuth, async (req: AuthRequest, res: Response) => {
  const { academyId } = req;
  
  try {
    const validated = UpgradeSchema.safeParse(req.body);
    if (!validated.success) {
      return sendError(res, fromError(validated.error).toString(), 400);
    }
    const { plan, payment_reference, billing_period } = validated.data;

    const durationDays = billing_period === 'annual' ? 365 : 30;
    const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();

    // Update academy plan
    const { error: updateError } = await req.supabase!
      .from('academies')
      .update({
        subscription_plan: plan,
        subscription_status: 'active',
        subscription_expires_at: expiresAt,
      })
      .eq('id', academyId);

    if (updateError) throw updateError;

    // Log in subscriptions table
    const { error: subError } = await req.supabase!.from('subscriptions').insert([{
      academy_id: academyId,
      plan,
      amount_inr: PLAN_LIMITS[plan as PlanName].price_inr,
      billing_period,
      status: 'active',
      expires_at: expiresAt,
      payment_reference: payment_reference || null,
    }]);

    if (subError) throw subError;

    sendSuccess(res, { plan, expires_at: expiresAt }, `Upgraded to ${plan} successfully`);
  } catch (err: unknown) {
    handleRouteError(res, err, 'POST_UPGRADE');
  }
});

export default router;

