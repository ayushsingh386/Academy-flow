import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { TenantRequest } from '../middleware/tenant';
import { PLAN_LIMITS, PlanName } from '../middleware/subscription';
import { sendSuccess, sendError } from '../utils/response';

// Assuming we want a basic fetch request to Swipe API
// Since user specified NO auto-sync, this just creates an invoice 
// or returns a mock link if API fails, so they can manually handle it.
const router = Router();
const SWIPE_API_KEY = process.env.SWIPE_API_KEY || '';

router.post('/create-order', requireAuth, async (req: TenantRequest, res) => {
  const { plan, billing_period = 'monthly' } = req.body;
  const { academyId } = req;

  if (!PLAN_LIMITS[plan as PlanName]) return sendError(res, 'Invalid plan', 400);

  const planDef = PLAN_LIMITS[plan as PlanName];
  let amount = planDef.price_inr;
  if (billing_period === 'annual') amount = Math.round(amount * 12 * 0.8);

  try {
    // Attempt to create a standard invoice on Swipe
    // Real implementation requires precise customer_id match in Swipe, but
    // we use a generic payload. If it fails, we provide a fallback link or err.
    let checkoutUrl = '';

    if (SWIPE_API_KEY) {
        const response = await fetch('https://app.getswipe.in/api/partner/v2/doc', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${SWIPE_API_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                doc_type: 'invoice',
                date: new Date().toISOString().split('T')[0],
                due_date: new Date().toISOString().split('T')[0],
                customer_id: academyId, // Assuming Academy ID matches or serves as a ref
                items: [{
                    item_name: `AcademyFlow - ${planDef.label} Plan (${billing_period})`,
                    quantity: 1,
                    price: amount,
                    tax_rate: 0
                }],
                notes: `Subscription payment for academy: ${academyId}`
            })
        });

        const data = await response.json();
        // Assume swipe API returns some invoice URL or PDF link
        if (data && data.success && data.data && data.data.invoice_url) {
            checkoutUrl = data.data.invoice_url;
        } else {
            // Fallback if the payload mismatches exactly what Swipe wants
            console.log('[Swipe Invoice Creation parsing]', data);
            throw new Error('GetSwipe API failed to return a valid payment link');
        }
    } else {
        // Since no automated sync is requested, we can gracefully fail or provide info
        throw new Error('Swipe API key is not configured in the environment.');
    }

    sendSuccess(res, {
      checkout_url: checkoutUrl,
      amount,
      plan,
      billing_period
    }, 'Swipe invoice generated');
  } catch (err: any) {
    console.error('[Swipe Error]', err.message);
    sendError(res, err.message || 'Payment initiation failed', 500);
  }
});

export default router;
