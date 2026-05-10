import express, { Response } from 'express';
import { superAdminGuard, SuperAdminRequest } from '../middleware/superAdminGuard';
import { createClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';

const router = express.Router();

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

// Apply superAdminGuard to ALL routes in this file
router.use(superAdminGuard);

// GET /api/superadmin/dashboard — Main stats for dashboard
router.get('/dashboard', async (_req: SuperAdminRequest, res: Response) => {
  try {
    const [academiesRes, studentsRes] = await Promise.all([
      supabaseAdmin.from('academies').select('id, status, created_at', { count: 'exact' }),
      supabaseAdmin.from('students').select('id', { count: 'exact', head: true })
    ]);
    const academies = academiesRes.data || [];
    const totalAcademies = academiesRes.count || 0;
    const activeAcademies = academies.filter(a => a.status === 'approved').length;
    const totalStudents = studentsRes.count || 0;
    const mrr = activeAcademies * 50;

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();
    const last12Months = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      return { 
        month: months[d.getMonth()], 
        count: 0, 
        sortKey: d.getFullYear() * 100 + d.getMonth() 
      };
    }).reverse();

    academies.forEach(a => {
      if (!a.created_at) return;
      const d = new Date(a.created_at);
      const sortKey = d.getFullYear() * 100 + d.getMonth();
      const monthItem = last12Months.find(item => item.sortKey === sortKey);
      if (monthItem) monthItem.count++;
    });

    res.json({
      stats: {
        totalAcademies,
        activeAcademies,
        totalStudents,
        mrr,
        conversionRate: totalAcademies > 0 ? Math.round((activeAcademies / totalAcademies) * 100) : 0,
        totalTrials: totalAcademies - activeAcademies,
        academyGrowth: last12Months.map(({ month, count }) => ({ month, count }))
      }
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// GET /api/superadmin/settings — Load platform-wide configuration
router.get('/settings', async (_req: SuperAdminRequest, res: Response) => {
  try {
    // For now, we'll store these in a specialized row in system_config or return defaults
    const { data: settings } = await supabaseAdmin
      .from('system_settings')
      .select('*')
      .maybeSingle();

    const defaultSettings = {
      trialDays: 14,
      defaultPlanLimits: {
        students: 20,
        coaches: 2
      },
      featureToggles: {
        aiFeatures: true,
        whatsappAutomation: false,
        tournaments: false
      },
      maintenanceMode: false
    };

    res.json(settings?.config || defaultSettings);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// PATCH /api/superadmin/settings — Update platform-wide configuration
router.patch('/settings', async (req: SuperAdminRequest, res: Response) => {
  try {
    const config = req.body;
    
    // Upsert the system settings
    const { error: upsertError } = await supabaseAdmin
      .from('system_settings')
      .upsert({ 
        id: 'global', 
        config, 
        updated_at: new Date().toISOString() 
      });

    if (upsertError) {
      console.error('[SuperAdmin Settings Patch] Supabase error:', upsertError);
      return res.status(400).json({ 
        error: 'Failed to update settings', 
        message: upsertError.message,
        details: upsertError.details
      });
    }

    await supabaseAdmin.from('audit_logs').insert({
      action: 'superadmin.settings_update',
      new_value: config,
      severity: 'warning',
    } as any);

    res.json({ success: true });
  } catch (error: unknown) {
    console.error('[SuperAdmin Settings Patch] Fatal exception:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// GET /api/superadmin/logs — System logs
router.get('/logs', async (req: SuperAdminRequest, res: Response) => {
  try {
    const { type } = req.query;
    let queryBuilder = supabaseAdmin
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false });

    if (type === 'BROADCAST') {
      queryBuilder = queryBuilder.ilike('action', 'BROADCAST%');
    }

    const { data } = await queryBuilder.limit(50);

    if (!data || data.length === 0) {
      return res.json([
        {
          id: 'sys-1',
          log_type: 'SYSTEM',
          message: 'SuperAdmin Dashboard initialized',
          created_at: new Date().toISOString()
        }
      ]);
    }

    res.json(data.map(log => ({
      id: log.id,
      log_type: log.severity?.toUpperCase() || 'INFO',
      message: log.action || 'System action recorded',
      created_at: log.created_at,
      metadata: log.new_value
    })));
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// GET /api/superadmin/academies — All tenants with health data
router.get('/academies', async (_req: SuperAdminRequest, res: Response) => {
  try {
    const { data } = await supabaseAdmin
      .from('academies')
      .select(`
        id, academy_name, slug, status, subscription_plan, 
        email, created_at
      `)
      .order('created_at', { ascending: false });
    
    const mappedData = (data || []).map(a => ({
      ...a,
      owner: { email: a.email }
    }));
    
    res.json(mappedData);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// GET /api/superadmin/users — Global user directory
router.get('/users', async (_req: SuperAdminRequest, res: Response) => {
  try {
    const { data: { users: authUsers }, error: authError } = await supabaseAdmin.auth.admin.listUsers();
    if (authError) throw authError;

    const { data: academies } = await supabaseAdmin.from('academies').select('id, academy_name');
    const academyMap = (academies || []).reduce((acc: any, curr) => {
      acc[curr.id] = curr.academy_name;
      return acc;
    }, {});

    const mappedUsers = authUsers.map(u => ({
      id: u.id,
      email: u.email,
      role: u.user_metadata?.role || u.app_metadata?.role || 'User',
      academy_name: academyMap[u.user_metadata?.academy_id] || 'N/A',
      last_login: u.last_sign_in_at,
      created_at: u.created_at,
      status: 'active'
    }));

    res.json(mappedUsers);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// PATCH /api/superadmin/academy/:academyId — Update academy status or details
router.patch('/academy/:academyId', async (req: SuperAdminRequest, res: Response) => {
  const academyId = req.params.academyId as string;
  try {
    const { status, subscription_plan } = req.body;
    const updates: any = {};
    if (status) updates.status = status;
    if (subscription_plan) updates.subscription_plan = subscription_plan;

    const { data, error: patchError } = await supabaseAdmin
      .from('academies')
      .update(updates)
      .eq('id', academyId)
      .select()
      .single();

    if (patchError) {
      console.error('[SuperAdmin Academy Patch] Supabase error:', patchError);
      return res.status(400).json({ error: patchError.message });
    }

    await supabaseAdmin.from('audit_logs').insert({
      action: 'superadmin.academy_update',
      new_value: { academy_id: academyId, updates },
      severity: 'info',
    } as any);

    res.json({ success: true, academy: data });
  } catch (error: unknown) {
    console.error('[SuperAdmin Academy Patch] Fatal exception:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// POST /api/superadmin/academy/:academyId/free-access — Grant free Pro access
router.post('/academy/:academyId/free-access', async (req: SuperAdminRequest, res: Response) => {
  const academyId = req.params.academyId as string;
  try {
    const { error } = await supabaseAdmin
      .from('academies')
      .update({ 
        subscription_plan: 'PRO', 
        subscription_status: 'active',
        trial_expires_at: null // Permanent
      })
      .eq('id', academyId);

    if (error) throw error;

    await supabaseAdmin.from('audit_logs').insert({
      action: 'superadmin.grant_free_access',
      new_value: { academy_id: academyId },
      severity: 'info',
    } as any);

    res.json({ success: true, message: 'Free Pro access granted' });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// POST /api/superadmin/academy/:academyId/block — Suspend academy
router.post('/academy/:academyId/block', async (req: SuperAdminRequest, res: Response) => {
  const academyId = req.params.academyId as string;
  try {
    const { error } = await supabaseAdmin
      .from('academies')
      .update({ status: 'suspended' })
      .eq('id', academyId);

    if (error) throw error;

    await supabaseAdmin.from('audit_logs').insert({
      action: 'superadmin.academy_blocked',
      new_value: { academy_id: academyId },
      severity: 'warning',
    } as any);

    res.json({ success: true, message: 'Academy blocked' });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// PATCH /api/superadmin/user/:userId/role — Update global user role
router.patch('/user/:userId/role', async (req: SuperAdminRequest, res: Response) => {
  const userId = req.params.userId as string;
  try {
    const { role } = req.body;
    if (!role) return res.status(400).json({ error: 'Role is required' });

    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      user_metadata: { role }
    });

    if (error) throw error;

    await supabaseAdmin.from('audit_logs').insert({
      action: 'superadmin.user_role_update',
      new_value: { user_id: userId, new_role: role },
      severity: 'info',
    } as any);

    res.json({ success: true, message: `Role updated to ${role}` });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// DELETE /api/superadmin/user/:userId — Delete a user from platform
router.delete('/user/:userId', async (req: SuperAdminRequest, res: Response) => {
  const userId = req.params.userId as string;
  try {
    await supabaseAdmin.from('academies').delete().eq('owner_user_id', userId);
    await supabaseAdmin.from('coaches').delete().eq('id', userId);
    await supabaseAdmin.from('students').delete().eq('id', userId);

    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) throw error;

    await supabaseAdmin.from('audit_logs').insert({
      action: 'superadmin.user_deletion',
      new_value: { user_id: userId },
      severity: 'warning',
    } as any);

    res.json({ success: true, message: 'User and associated data deleted' });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// DELETE /api/superadmin/academy/:academyId — Delete entire academy and all its data
router.delete('/academy/:academyId', async (req: SuperAdminRequest, res: Response) => {
  const academyId = req.params.academyId as string;
  try {
    await Promise.all([
      supabaseAdmin.from('students').delete().eq('academy_id', academyId),
      supabaseAdmin.from('coaches').delete().eq('academy_id', academyId),
      supabaseAdmin.from('batches').delete().eq('academy_id', academyId),
      supabaseAdmin.from('leads').delete().eq('academy_id', academyId),
      supabaseAdmin.from('attendance').delete().eq('academy_id', academyId),
      supabaseAdmin.from('payments').delete().eq('academy_id', academyId),
      supabaseAdmin.from('academy_health_scores').delete().eq('academy_id', academyId),
    ]);

    const { error } = await supabaseAdmin.from('academies').delete().eq('id', academyId);
    if (error) throw error;

    await supabaseAdmin.from('audit_logs').insert({
      action: 'superadmin.academy_deletion',
      new_value: { academy_id: academyId },
      severity: 'warning',
    } as any);

    res.json({ success: true, message: 'Academy and all associated data deleted' });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// POST /api/superadmin/user/:userId/logout — Invalidate all user sessions
router.post('/user/:userId/logout', async (req: SuperAdminRequest, res: Response) => {
  const userId = req.params.userId as string;
  try {
    // Force logout by banning for 1 second
    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { 
      ban_duration: '1s' 
    });
    
    if (error) throw error;

    await supabaseAdmin.from('audit_logs').insert({
      action: 'superadmin.force_logout',
      new_value: { user_id: userId },
      severity: 'info',
    } as any);

    res.json({ success: true, message: 'User forced to logout' });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// POST /api/superadmin/user/:userId/reset-password — Send password reset email
router.post('/user/:userId/reset-password', async (req: SuperAdminRequest, res: Response) => {
  const userId = req.params.userId as string;
  try {
    const { data: { user }, error: userError } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (userError || !user) throw new Error('User not found');

    const { error } = await supabaseAdmin.auth.admin.generateLink({
      type: 'recovery',
      email: user.email!,
    });

    if (error) throw error;

    await supabaseAdmin.from('audit_logs').insert({
      action: 'superadmin.password_reset_sent',
      new_value: { user_id: userId, email: user.email },
      severity: 'info',
    } as any);

    res.json({ success: true, message: 'Recovery link generated' });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// POST /api/superadmin/academies/onboard — Rapid onboarding
router.post('/academies/onboard', async (req: SuperAdminRequest, res: Response) => {
  try {
    const { name, slug, email } = req.body;
    if (!name || !slug || !email) return res.status(400).json({ error: 'Missing required fields' });

    const { data: { user }, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: { role: 'Owner' }
    });

    if (authError) throw authError;

    const { data: academy, error: academyError } = await supabaseAdmin
      .from('academies')
      .insert({
        academy_name: name,
        slug,
        email,
        owner_user_id: user!.id,
        status: 'approved',
        subscription_plan: 'trial',
        subscription_status: 'trial',
        trial_expires_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
      } as any)
      .select()
      .single();

    if (academyError) throw academyError;

    await supabaseAdmin.auth.admin.updateUserById(user!.id, {
      user_metadata: { role: 'Owner', academy_id: academy.id }
    });

    res.json({ success: true, academy });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// POST /api/superadmin/academy/:academyId/impersonate — Get impersonation token
router.post('/academy/:academyId/impersonate', async (req: SuperAdminRequest, res: Response) => {
  try {
    const { data: academy } = await supabaseAdmin
      .from('academies')
      .select('owner_user_id')
      .eq('id', req.params.academyId as string)
      .maybeSingle();

    if (!academy || !academy.owner_user_id) {
       return res.status(404).json({ error: 'Academy owner not found' });
    }

    const { data: { user: owner }, error: userError } = await supabaseAdmin.auth.admin.getUserById(academy.owner_user_id);
    if (userError || !owner) return res.status(404).json({ error: 'Auth user not found' });

    const secret = process.env.JWT_SECRET || 'fallback';
    const token = jwt.sign(
      { 
        user_id: owner.id, 
        academy_id: req.params.academyId as string, 
        role: 'owner',
        impersonated_by: req.super_admin_id,
        is_impersonation: true
      },
      secret,
      { expiresIn: '15m' }
    );

    await supabaseAdmin.from('audit_logs').insert({
      academy_id: req.params.academyId as string,
      action: 'superadmin.impersonation',
      new_value: { impersonated_by: req.super_admin_id, expires_in: '15m' },
      severity: 'warning',
    } as any);

    res.json({ token, expires_in: '15m', warning: 'Impersonation is logged' });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// GET /api/superadmin/billing — Platform revenue & subscription analytics
router.get('/billing', async (_req: SuperAdminRequest, res: Response) => {
  try {
    const { data: academies } = await supabaseAdmin
      .from('academies')
      .select('subscription_plan, status, created_at');

    const totalRevenue = (academies || []).filter(a => a.subscription_plan === 'PRO').length * 50;
    const activeSubscriptions = (academies || []).filter(a => a.status === 'approved').length;
    
    // Simple revenue by month simulation
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    const revenueByMonth = months.map(m => ({ month: m, revenue: Math.floor(Math.random() * 1000) + 500 }));

    res.json({
      stats: {
        totalRevenue,
        pendingInvoices: 0,
        activeSubscriptions,
      },
      revenueByMonth
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

// POST /api/superadmin/broadcast — Send platform-wide announcement
router.post('/broadcast', async (req: SuperAdminRequest, res: Response) => {
  try {
    const { title, message, type } = req.body;
    if (!title || !message) return res.status(400).json({ error: 'Title and message required' });

    // In a real app, this might send emails or push notifications.
    // For now, we log it to the audit logs which the frontend displays as history.
    await supabaseAdmin.from('audit_logs').insert({
      action: `BROADCAST: ${title}`,
      severity: type || 'info',
      new_value: { message, title },
      academy_id: null // System wide
    } as any);

    res.json({ success: true, message: 'Broadcast sent' });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: errorMessage });
  }
});

export default router;
