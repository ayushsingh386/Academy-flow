import { Router, Response } from 'express';
import { supabase as supabaseAdmin } from '../config/supabase';
import { requireAuth, requireRole, AuthRequest } from '../middleware/auth';
import { z } from 'zod';
import { fromZodError } from 'zod-validation-error';
import { sendSuccess, sendError, handleRouteError } from '../utils/response';
import { SupabaseClient } from '@supabase/supabase-js';
import multer from 'multer';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB limit
  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPEG, and WEBP images are allowed'));
    }
  }
});


const AcademySettingsSchema = z.object({
  academy_name: z.string().min(2).optional(),
  logo_url: z.string().url().or(z.literal('')).optional().nullable(),
  contact_number: z.string().optional(),
  academy_address: z.string().optional(),
  academy_website: z.string().regex(/^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})[\/\w .-]*\/?$/).or(z.literal('')).optional().nullable(),
  description: z.string().optional(),
  primary_color: z.string().regex(/^#[0-9A-F]{6}$/i).optional(),
  secondary_color: z.string().regex(/^#[0-9A-F]{6}$/i).optional(),
  timezone: z.string().optional(),
  date_format: z.string().optional(),
  notification_prefs: z.record(z.string(), z.boolean()).optional(),
  branding_settings: z.record(z.string(), z.any()).optional(),
  swipe_api_key: z.string().optional().nullable(),
  razorpay_key_id: z.string().optional().nullable(),
  razorpay_key_secret: z.string().optional().nullable(),
  payment_gateway_preference: z.enum(['SWIPE', 'RAZORPAY']).optional(),
  attendance_risk_threshold_percent: z.number().min(0).max(100).optional(),
});

const ProvisionAcademySchema = z.object({
  name: z.string().min(2),
  website: z.string().regex(/^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})[\/\w .-]*\/?$/).or(z.literal('')).optional().nullable(),
  address: z.string().optional(),
});

/**
 * Generates a unique, URL-safe slug from a string.
 */
const generateSlug = async (supabaseClient: SupabaseClient, name: string): Promise<string> => {
  const baseSlug = name.toLowerCase()
    .replace(/[^\w\s-]/g, '') // Remove non-word chars
    .replace(/[\s_-]+/g, '')  // Remove spaces/underscores (SaaS standard: compact)
    .trim();

  let slug = baseSlug;
  let counter = 1;
  let isUnique = false;

  while (!isUnique) {
    const { data } = await supabaseClient
      .from('academies')
      .select('id')
      .eq('slug', slug)
      .maybeSingle();

    if (!data) {
      isUnique = true;
    } else {
      slug = `${baseSlug}${counter}`;
      counter++;
    }
  }

  return slug;
};

const router = Router();

// GET Academy Settings for the active tenant
router.get('/settings', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    if (!academyId) return sendError(res, 'Academy ID not provided', 400);

    const { data: academy, error } = await req.supabase!
      .from('academies')
      .select('*')
      .eq('id', academyId)
      .single();

    if (error) throw error;
    if (!academy) return sendError(res, 'Academy not found', 404);
    
    sendSuccess(res, academy, 'Academy settings retrieved successfully');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// UPDATE Academy Settings
router.put('/settings', requireAuth, requireRole(['Admin']), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    if (!academyId) return sendError(res, 'Academy ID not provided', 400);

    const validation = AcademySettingsSchema.safeParse(req.body);
    if (!validation.success) {
      return sendError(res, fromZodError(validation.error).message, 400);
    }

    const { 
      academy_name, logo_url, contact_number, academy_address, 
      academy_website, description, primary_color, secondary_color,
      timezone, date_format, notification_prefs, branding_settings,
      swipe_api_key, razorpay_key_id, razorpay_key_secret, payment_gateway_preference,
      attendance_risk_threshold_percent
    } = validation.data;

    const updateData: Record<string, any> = {
      updated_at: new Date().toISOString()
    };

    if (academy_name) updateData.academy_name = academy_name;
    if (logo_url !== undefined) updateData.logo_url = logo_url;
    if (contact_number !== undefined) updateData.contact_number = contact_number;
    if (academy_address !== undefined) updateData.academy_address = academy_address;
    if (academy_website !== undefined) updateData.academy_website = academy_website;
    if (description !== undefined) updateData.description = description;
    if (primary_color) updateData.primary_color = primary_color;
    if (secondary_color !== undefined) updateData.secondary_color = secondary_color;
    if (timezone !== undefined) updateData.timezone = timezone;
    if (date_format !== undefined) updateData.date_format = date_format;
    if (notification_prefs !== undefined) updateData.notification_prefs = notification_prefs;
    if (branding_settings !== undefined) updateData.branding_settings = branding_settings;
    if (swipe_api_key !== undefined) updateData.swipe_api_key = swipe_api_key;
    if (razorpay_key_id !== undefined) updateData.razorpay_key_id = razorpay_key_id;
    if (razorpay_key_secret !== undefined) updateData.razorpay_key_secret = razorpay_key_secret;
    if (payment_gateway_preference !== undefined) updateData.payment_gateway_preference = payment_gateway_preference;
    if (attendance_risk_threshold_percent !== undefined) updateData.attendance_risk_threshold_percent = attendance_risk_threshold_percent;

    const { data, error } = await req.supabase!
      .from('academies')
      .update(updateData)
      .eq('id', academyId)
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Academy settings updated successfully');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// GET Security Logs (Login Activity)
router.get('/settings/security', requireAuth, requireRole(['Admin']), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('login_activity')
      .select('*')
      .eq('academy_id', academyId)
      .order('login_at', { ascending: false })
      .limit(50);

    if (error) throw error;
    sendSuccess(res, data, 'Security logs retrieved');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// UPDATE Academy Slug (Subdomain)
router.patch('/settings/slug', requireAuth, requireRole(['Admin']), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { slug } = req.body;

    if (!slug || slug.length < 3) return sendError(res, 'Slug must be at least 3 characters', 400);
    if (!/^[a-z0-9-]+$/.test(slug)) return sendError(res, 'Invalid slug format (lowercase, numbers, and hyphens only)', 400);

    // Check uniqueness
    const { data: existing } = await req.supabase!
      .from('academies')
      .select('id')
      .eq('slug', slug)
      .neq('id', academyId)
      .maybeSingle();

    if (existing) return sendError(res, 'This slug is already taken', 400);

    const { data, error } = await req.supabase!
      .from('academies')
      .update({ slug, updated_at: new Date().toISOString() })
      .eq('id', academyId)
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Academy URL updated successfully');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// UPLOAD Academy Logo
router.post('/settings/upload-logo', requireAuth, requireRole(['Admin']), upload.single('image'), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    if (!req.file) return sendError(res, 'No file uploaded', 400);

    const fileName = `logos/${academyId}-${Date.now()}.png`;
    const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
      .from('academy-assets')
      .upload(fileName, req.file.buffer, {
        contentType: 'image/png',
        upsert: true
      });

    if (uploadError) throw uploadError;

    const { data: { publicUrl } } = supabaseAdmin.storage
      .from('academy-assets')
      .getPublicUrl(fileName);

    const { data: academy, error: updateError } = await req.supabase!
      .from('academies')
      .update({ logo_url: publicUrl, updated_at: new Date().toISOString() })
      .eq('id', academyId)
      .select()
      .maybeSingle();

    if (updateError) throw updateError;
    if (!academy) return sendError(res, 'Academy not found or access denied', 404);

    sendSuccess(res, academy, 'Logo updated successfully');
  } catch (err: any) {
    if (err.message?.includes('bucket') || err.message?.includes('Storage')) {
      return sendError(res, 'Storage service error. Please ensure the academy-assets bucket exists.', 500);
    }
    handleRouteError(res, err, 'Academy/UploadLogo');
  }
});

// UPLOAD Academy Favicon
router.post('/settings/upload-favicon', requireAuth, requireRole(['Admin']), upload.single('image'), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    if (!req.file) return sendError(res, 'No file uploaded', 400);

    const fileName = `favicons/${academyId}-${Date.now()}.png`;
    const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
      .from('academy-assets')
      .upload(fileName, req.file.buffer, {
        contentType: 'image/png',
        upsert: true
      });

    if (uploadError) throw uploadError;

    const { data: { publicUrl } } = supabaseAdmin.storage
      .from('academy-assets')
      .getPublicUrl(fileName);

    const { data: academy, error: updateError } = await req.supabase!
      .from('academies')
      .update({ favicon_url: publicUrl, updated_at: new Date().toISOString() })
      .eq('id', academyId)
      .select()
      .maybeSingle();

    if (updateError) throw updateError;
    if (!academy) return sendError(res, 'Academy not found or access denied', 404);

    sendSuccess(res, academy, 'Favicon updated successfully');
  } catch (err: any) {
    if (err.message?.includes('bucket') || err.message?.includes('Storage')) {
      return sendError(res, 'Storage service error. Please ensure the academy-assets bucket exists.', 500);
    }
    handleRouteError(res, err, 'Academy/UploadFavicon');
  }
});

// DANGER ZONE: Reset Academy Data
router.post('/settings/danger/reset', requireAuth, requireRole(['Owner']), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { confirmation } = req.body;

    if (confirmation !== 'RESET MY DATA') {
      return sendError(res, 'Invalid confirmation text', 400);
    }

    // Delete related data (order matters for FKs)
    const tables = ['attendance', 'payments', 'students', 'leads', 'batches', 'coaches', 'staff_members', 'activities'];
    
    for (const table of tables) {
      const { error } = await req.supabase!
        .from(table)
        .delete()
        .eq('academy_id', academyId);
      
      if (error) console.error(`[Reset] Error clearing ${table}:`, error.message);
    }

    sendSuccess(res, null, 'All academy data has been cleared successfully.');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// DANGER ZONE: Delete Academy
router.delete('/settings/danger/delete', requireAuth, requireRole(['Owner']), async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { confirmation } = req.body;

    if (confirmation !== 'DELETE ACADEMY') {
      return sendError(res, 'Invalid confirmation text', 400);
    }

    // Supabase will handle cascade deletes if configured, but let's be explicit if needed
    const { error } = await req.supabase!
      .from('academies')
      .delete()
      .eq('id', academyId);

    if (error) throw error;

    sendSuccess(res, null, 'Academy and all associated data deleted permanently.');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// GET Academy Stats (Dashboard summary)
router.get('/stats', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    if (!academyId) return sendError(res, 'Academy ID not provided', 400);

    // Get lead count
    const { count: leadCount } = await req.supabase!.from('leads').select('*', { count: 'exact', head: true }).eq('academy_id', academyId);
    
    // Get student count
    const { count: studentCount } = await req.supabase!.from('students').select('*', { count: 'exact', head: true }).eq('academy_id', academyId);
    
    // Get revenue sum (for COMPLETED payments)
    const { data: payments } = await req.supabase!.from('payments').select('amount').eq('academy_id', academyId).eq('status', 'COMPLETED');
    const totalRevenue = payments?.reduce((sum, p) => sum + Number(p.amount), 0) || 0;

    // Get level distribution
    const { data: levelsData } = await req.supabase!.from('students').select('level').eq('academy_id', academyId);
    const levels = {
      Beginner: levelsData?.filter(s => s.level === 'Beginner').length || 0,
      Intermediate: levelsData?.filter(s => s.level === 'Intermediate').length || 0,
      Advanced: levelsData?.filter(s => s.level === 'Advanced').length || 0,
      Elite: levelsData?.filter(s => s.level === 'Elite').length || 0,
    };

    sendSuccess(res, {
      leadCount: leadCount || 0,
      studentCount: studentCount || 0,
      totalRevenue,
      levels
    }, 'Academy stats retrieved successfully');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// GET Lead Trends (Growth Data)
router.get('/lead-trends', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    
    // Fetch leads and students created at timestamps
    const { data: leads } = await req.supabase!.from('leads').select('created_at').eq('academy_id', academyId);
    const { data: students } = await req.supabase!.from('students').select('created_at').eq('academy_id', academyId);

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const currentMonth = new Date().getMonth();
    
    // Generate last 6 months list
    const last6Months: any[] = [];
    for(let i = 5; i >= 0; i--) {
        const d = new Date();
        d.setMonth(currentMonth - i);
        last6Months.push({
            month: months[d.getMonth()],
            monthIndex: d.getMonth(),
            year: d.getFullYear(),
            leads: 0,
            enrolled: 0
        });
    }

    // Aggregate Leads
    leads?.forEach(l => {
        const d = new Date(l.created_at);
        const match = last6Months.find(m => m.monthIndex === d.getMonth() && m.year === d.getFullYear());
        if (match) match.leads++;
    });

    // Aggregate Students
    students?.forEach(s => {
        const d = new Date(s.created_at);
        const match = last6Months.find(m => m.monthIndex === d.getMonth() && m.year === d.getFullYear());
        if (match) match.enrolled++;
    });

    sendSuccess(res, last6Months, 'Lead trends retrieved successfully');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// PROVISION New Academy
router.post('/provision', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const validation = ProvisionAcademySchema.safeParse(req.body);
    if (!validation.success) {
      return sendError(res, fromZodError(validation.error).message, 400);
    }

    const { name, website, address } = validation.data;

    // 0. Generate unique slug - Using supabaseAdmin (service role) for slug generation to ensure absolute uniqueness across SaaS
    const slug = await generateSlug(supabaseAdmin, name);

    // 1. Create Academy Record
    const trialDays = 14;
    const { data: academy, error: academyError } = await supabaseAdmin
      .from('academies')
      .insert([{ 
        academy_name: name, 
        slug,
        academy_website: website,
        academy_address: address,
        owner_user_id: req.user!.id,
        status: 'approved',
        subscription_status: 'trial',
        trial_expires_at: new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000).toISOString(),
        created_at: new Date().toISOString() 
      }])
      .select()
      .single();

    if (academyError) throw academyError;

    // 2. Update User Metadata (Supabase Admin API - requires Service Role)
    const { error: userError } = await supabaseAdmin.auth.admin.updateUserById(
       req.user!.id,
       { 
         user_metadata: { ...((req.user as any)?.user_metadata || {}), academy_id: academy.id },
         app_metadata: { ...((req.user as any)?.app_metadata || {}), academy_id: academy.id }
       }
    );

    if (userError) {
        console.warn('[Provisioning Warning] Could not update user metadata/app_metadata:', userError.message);
    }

    sendSuccess(res, academy, 'Academy provisioned successfully');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// SaaS Management: Approve Academy (Super Admin Only)
router.patch('/saas/approve/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    if (req.role !== 'super_admin') {
      return sendError(res, 'Forbidden: Super Admin access required', 403);
    }

    const { status } = req.body;
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return sendError(res, 'Invalid status', 400);
    }

    // Using global supabase because super admin manages ALL academies
    const { data, error } = await supabaseAdmin
      .from('academies')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, `Academy status updated to ${status}`);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// SaaS Management: Update Subscription (Super Admin Only)
router.patch('/saas/subscription/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    if (req.role !== 'super_admin') {
      return sendError(res, 'Forbidden: Super Admin access required', 403);
    }

    const { subscription_status, trial_expires_at } = req.body;
    const updateData: any = { updated_at: new Date().toISOString() };
    if (subscription_status) updateData.subscription_status = subscription_status;
    if (trial_expires_at) updateData.trial_expires_at = trial_expires_at;

    // Global supabase for super admin
    const { data, error } = await supabaseAdmin
      .from('academies')
      .update(updateData)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Subscription updated successfully');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

// SaaS Management: Get All Academies (Super Admin Only)
router.get('/saas/academies', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    if (req.role !== 'super_admin') {
      return sendError(res, 'Forbidden: Super Admin access required', 403);
    }

    // Global supabase for super admin
    const { data, error } = await supabaseAdmin
      .from('academies')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    sendSuccess(res, data);
  } catch (err: unknown) {
    handleRouteError(res, err, 'SaaS/GetAcademies');
  }
});

// Mock Payment Success
router.post('/saas/subscribe', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { plan, billing } = req.body; // 'free' | 'starter' | 'pro'

    const { data, error } = await req.supabase!
      .from('academies')
      .update({ 
        subscription_status: 'active',
        subscription_plan: plan,
        updated_at: new Date().toISOString() 
      })
      .eq('id', academyId)
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, `Successfully subscribed to ${plan} (${billing}) plan`);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message, 500);
  }
});

export default router;


