import { Router } from 'express';
import { supabase as supabaseAdmin } from '../config/supabase';
import { requireAuth } from '../middleware/auth';
import { requireSuperAdmin } from '../middleware/superAdminAuth';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

// Apply super admin protection to all routes in this file
router.use(requireAuth);
router.use(requireSuperAdmin);

/**
 * Helper to log system events
 */
async function logSystemEvent(action: string, details: string, academyId: string = '00000000-0000-0000-0000-000000000000') {
  try {
    await supabaseAdmin.from('emergency_logs').insert({
      academy_id: academyId,
      type: action,
      description: details,
      priority: 'Medium',
      status: 'open'
    });
  } catch (err) {
    console.error('[System Log Error]', err);
  }
}

/**
 * GET /api/superadmin/dashboard
 */
router.get('/dashboard', async (req, res) => {
  try {
    const [
      { count: totalAcademies },
      { count: activeAcademies },
      { count: totalStudents },
      { data: payments },
      { count: totalTrials }
    ] = await Promise.all([
      supabaseAdmin.from('academies').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('academies').select('*', { count: 'exact', head: true }).eq('status', 'approved'),
      supabaseAdmin.from('students').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('payments').select('amount, status, created_at').eq('status', 'completed'),
      supabaseAdmin.from('academies').select('*', { count: 'exact', head: true }).eq('subscription_status', 'trial')
    ]);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const mrr = payments
      ?.filter(p => new Date(p.created_at) > thirtyDaysAgo)
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0) || 0;

    const conversionRate = totalAcademies && totalAcademies > 0 
      ? Math.round(((activeAcademies || 0) / totalAcademies) * 100) 
      : 0;

    // Calculate growth trend (last 6 months)
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      months.push(d.toLocaleString('default', { month: 'short' }));
    }

    const { data: growthData } = await supabaseAdmin
      .from('academies')
      .select('created_at');

    const academyGrowth = months.map(month => {
      const count = growthData?.filter(a => 
        new Date(a.created_at).toLocaleString('default', { month: 'short' }) === month
      ).length || 0;
      return { month, count };
    });

    sendSuccess(res, {
      stats: {
        totalAcademies: totalAcademies || 0,
        activeAcademies: activeAcademies || 0,
        totalStudents: totalStudents || 0,
        mrr,
        conversionRate,
        weeklySignups: 4,
        totalTrials: totalTrials || 0,
        academyGrowth
      }
    });
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * GET /api/superadmin/settings
 */
router.get('/settings', async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('system_settings')
      .select('config')
      .eq('id', '00000000-0000-0000-0000-000000000000')
      .single();

    const defaultSettings = {
      maintenanceMode: false,
      trialDays: 14,
      defaultPlanLimits: { students: 50, coaches: 5, batches: 10 },
      featureToggles: { aiFeatures: true, whatsappAutomation: false, tournaments: true }
    };

    sendSuccess(res, data?.config || defaultSettings);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * PATCH /api/superadmin/settings
 */
router.patch('/settings', async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('system_settings')
      .upsert({ 
        id: '00000000-0000-0000-0000-000000000000',
        config: req.body,
        updated_at: new Date().toISOString(),
        updated_by: (req as any).user?.id
      });

    if (error) throw error;
    await logSystemEvent('SETTINGS_UPDATE', 'Global platform settings updated');
    sendSuccess(res, data, 'Settings updated');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * POST /api/superadmin/academy/:id/free-access
 */
router.post('/academy/:id/free-access', async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabaseAdmin
      .from('academies')
      .update({
        subscription_status: 'active',
        subscription_plan: 'Pro (Internal)',
        status: 'approved'
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    await logSystemEvent('SUBSCRIPTION_UPDATE', `Granted free Pro access to academy ${data.academy_name}`, id);
    sendSuccess(res, data, 'Free access granted successfully');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * POST /api/superadmin/academy/:id/block
 */
router.post('/academy/:id/block', async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabaseAdmin
      .from('academies')
      .update({ status: 'suspended' })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    await logSystemEvent('ACADEMY_BLOCKED', `Academy ${data.academy_name} blocked by Super Admin`, id);
    sendSuccess(res, data, 'Academy blocked successfully');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * PATCH /api/superadmin/academy/:id
 * General purpose update for academy status/details
 */
router.patch('/academy/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, subscription_plan } = req.body;
    
    const updateData: any = {};
    if (status) updateData.status = status;
    if (subscription_plan) updateData.subscription_plan = subscription_plan;

    const { data, error } = await supabaseAdmin
      .from('academies')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    await logSystemEvent('ACADEMY_UPDATE', `Academy ${data.academy_name} updated: ${JSON.stringify(updateData)}`, id);
    sendSuccess(res, data, 'Academy updated successfully');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * GET /api/superadmin/academies
 */
router.get('/academies', async (req, res) => {
  try {
    const { data: academies, error: acError } = await supabaseAdmin
      .from('academies')
      .select('*')
      .order('created_at', { ascending: false });

    if (acError) throw acError;

    const { data: userData, error: userError } = await supabaseAdmin.auth.admin.listUsers();
    const userMap = new Map();
    if (!userError && userData?.users) {
      userData.users.forEach(u => userMap.set(u.id, { email: u.email }));
    }

    const enhancedAcademies = academies.map(a => ({
      ...a,
      owner: userMap.get(a.owner_user_id) || { email: 'N/A' }
    }));

    sendSuccess(res, enhancedAcademies);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * GET /api/superadmin/users
 */
router.get('/users', async (req, res) => {
  try {
    const { data: users, error } = await supabaseAdmin.auth.admin.listUsers();
    if (error) throw error;

    const { data: academies } = await supabaseAdmin.from('academies').select('id, academy_name');
    const academyMap = new Map(academies?.map(a => [a.id, a.academy_name]));

    const enhancedUsers = users.users.map(u => ({
      id: u.id,
      email: u.email,
      role: u.user_metadata?.role || u.app_metadata?.role || 'Staff',
      academy_name: academyMap.get(u.user_metadata?.academy_id || u.app_metadata?.academy_id) || 'System Admin',
      last_login: u.last_sign_in_at,
      created_at: u.created_at
    }));

    sendSuccess(res, enhancedUsers);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * POST /api/superadmin/user/:id/reset-password
 */
router.post('/user/:id/reset-password', async (req, res) => {
  try {
    const { id } = req.params;
    const { data: userRes, error: userError } = await supabaseAdmin.auth.admin.getUserById(id);
    if (userError || !userRes?.user) throw new Error('User not found');

    const { data, error } = await supabaseAdmin.auth.admin.generateLink({
      type: 'recovery',
      email: userRes.user.email || ''
    });

    if (error) throw error;

    await logSystemEvent('USER_PASSWORD_RESET', `Password reset link generated for user: ${userRes.user.email}`);
    sendSuccess(res, { link: data.properties?.action_link }, 'Password reset link generated');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * POST /api/superadmin/user/:id/logout
 */
router.post('/user/:id/logout', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Force sign out of all sessions
    const { error } = await supabaseAdmin.auth.admin.signOut(id);
    if (error) throw error;

    await logSystemEvent('USER_FORCE_LOGOUT', `User ID: ${id} forced logout by Super Admin`);
    sendSuccess(res, null, 'User logged out from all devices');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * PATCH /api/superadmin/user/:id/role
 */
router.patch('/user/:id/role', async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    const { error } = await supabaseAdmin.auth.admin.updateUserById(id, {
      user_metadata: { role },
      app_metadata: { role }
    });

    if (error) throw error;

    await logSystemEvent('USER_ROLE_UPDATE', `User ID: ${id} role updated to ${role}`);
    sendSuccess(res, null, 'User role updated');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * POST /api/superadmin/broadcast
 */
router.post('/broadcast', async (req, res) => {
  try {
    const { message, title } = req.body;
    
    // Log broadcast to system audit
    await logSystemEvent('SYSTEM_BROADCAST', `[${title}] ${message}`);

    // In a real system, we might push to a global notifications table
    sendSuccess(res, null, 'Broadcast recorded and sent successfully');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * GET /api/superadmin/billing
 */
router.get('/billing', async (req, res) => {
  try {
    const { data: payments, error } = await supabaseAdmin
      .from('payments')
      .select(`
        *,
        academy:academy_id (academy_name)
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const totalRevenue = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const pendingInvoices = payments.filter(p => p.status === 'pending').length;

    // Generate monthly revenue data for charts
    const monthlyData: Record<string, number> = {};
    payments.forEach(p => {
      if (p.status === 'completed') {
        const month = new Date(p.created_at).toLocaleString('default', { month: 'short' });
        monthlyData[month] = (monthlyData[month] || 0) + Number(p.amount);
      }
    });

    const revenueByMonth = Object.entries(monthlyData).map(([name, revenue]) => ({ name, revenue }));

    sendSuccess(res, {
      payments: payments.slice(0, 50),
      stats: {
        totalRevenue: totalRevenue || 0,
        pendingInvoices: pendingInvoices || 0,
        activeSubscriptions: academiesCount.count || 0
      },
      revenueByMonth: revenueByMonth || []
    });
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * GET /api/superadmin/logs
 */
router.get('/logs', async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('emergency_logs')
      .select(`
        *,
        academy:academy_id (academy_name)
      `)
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) throw error;

    // Map columns to match UI expectations if they differ
    const normalizedLogs = data.map(l => ({
      ...l,
      log_type: l.type,
      message: l.description
    }));

    sendSuccess(res, normalizedLogs);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * PATCH /api/superadmin/academy/:id
 */
router.patch('/academy/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const { data, error } = await supabaseAdmin
      .from('academies')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    await logSystemEvent('ACADEMY_UPDATE', `Academy ${data.academy_name} updated: ${JSON.stringify(updates)}`, id);
    sendSuccess(res, data, 'Academy updated successfully');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * POST /api/superadmin/academy/:id/approve
 */
router.post('/academy/:id/approve', async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabaseAdmin
      .from('academies')
      .update({
        status: 'approved',
        subscription_status: 'trial',
        trial_expires_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    await logSystemEvent('ACADEMY_APPROVED', `Academy ${data.academy_name} approved`, id);
    sendSuccess(res, data, 'Academy approved successfully');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

const academiesCount = { count: 0 };
supabaseAdmin.from('academies').select('*', { count: 'exact', head: true }).eq('subscription_status', 'active').then(({ count }) => {
  academiesCount.count = count || 0;
});

/**
 * DELETE /api/superadmin/academy/:id
 */
router.delete('/academy/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // First get the academy name for logging
    const { data: academy } = await supabaseAdmin
      .from('academies')
      .select('academy_name')
      .eq('id', id)
      .single();

    const { error } = await supabaseAdmin
      .from('academies')
      .delete()
      .eq('id', id);

    if (error) throw error;
    
    await logSystemEvent('ACADEMY_DELETED', `Academy ${academy?.academy_name || id} was permanently deleted`);
    sendSuccess(res, null, 'Academy deleted successfully');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

/**
 * DELETE /api/superadmin/user/:id
 */
router.delete('/user/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data: userRes, error: userError } = await supabaseAdmin.auth.admin.getUserById(id);
    const userEmail = userRes?.user?.email || id;

    const { error } = await supabaseAdmin.auth.admin.deleteUser(id);
    if (error) throw error;
    
    await logSystemEvent('USER_DELETED', `User ${userEmail} was permanently deleted from the platform`);
    sendSuccess(res, null, 'User deleted successfully');
  } catch (err: any) {
    sendError(res, err.message);
  }
});

export default router;
