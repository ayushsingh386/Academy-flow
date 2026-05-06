import { Router } from 'express';
import { supabase as supabaseAdmin } from '../config/supabase';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

/**
 * Public route to fetch academy branding by slug.
 * Used by the frontend to show logo/name on login/landing pages.
 */
router.get('/branding/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    
    const { data, error } = await supabaseAdmin
      .from('academies')
      .select('academy_name, logo_url, status')
      .eq('slug', slug)
      .single();

    if (error || !data) {
      return sendError(res, 'Academy not found', 404);
    }

    sendSuccess(res, data);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error';
    console.error(`[SaaS Branding Error]`, message);
    sendError(res, 'An error occurred while fetching branding', 500);
  }
});

export default router;

