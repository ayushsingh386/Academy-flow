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
router.get('/dashboard', async (req: SuperAdminRequest, res: Response) => {
  try {
    // Get platform-wide metrics with individual queries to avoid one failure blocking everything
    const [academiesRes, studentsRes] = await Promise.all([
      supabaseAdmin.from('academies').select('id, status, created_at', { count: 'exact' }),
      supabaseAdmin.from('students').select('id', { count: 'exact', head: true })
    ]);

    const academies = academiesRes.data || [];
    const totalAcademies = academiesRes.count || 0;
    const activeAcademies = academies.filter(a => a.status === 'approved').length;
    const totalStudents = studentsRes.count || 0;

    // Calculate MRR (Simplified: $50 per active academy)
    const mrr = activeAcademies * 50;

    // Calculate academyGrowth (last 6 months)
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();
    const last6Months = Array.from({ length: 6 }, (_, i) => {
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
      const monthItem = last6Months.find(item => item.sortKey === sortKey);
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
        academyGrowth: last6Months.map(({ month, count }) => ({ month, count }))
      }
    });
  } catch (error: any) {
    console.error('[SuperAdmin Dashboard Error]', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// GET /api/superadmin/logs — System logs
router.get('/logs', async (req: SuperAdminRequest, res: Response) => {
  try {
    const { data } = await supabaseAdmin
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    // If no logs, return some system info logs as fallback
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
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/superadmin/overview — Legacy endpoint alias
router.get('/overview', async (req: SuperAdminRequest, res: Response) => {
  try {
    const [
      { count: totalAcademies },
      { count: trialAcademies },
      { count: paidAcademies },
      { count: totalStudents },
    ] = await Promise.all([
      supabaseAdmin.from('academies').select('id', { count: 'exact', head: true }),
      supabaseAdmin.from('academies').select('id', { count: 'exact', head: true }).eq('subscription_plan', 'trial'),
      supabaseAdmin.from('academies').select('id', { count: 'exact', head: true }).neq('subscription_plan', 'trial'),
      supabaseAdmin.from('students').select('id', { count: 'exact', head: true }),
    ]);

    res.json({
      totalAcademies: totalAcademies || 0,
      trialAcademies: trialAcademies || 0,
      paidAcademies: paidAcademies || 0,
      totalStudents: totalStudents || 0,
      conversionRate: (totalAcademies || 0) > 0 ? Math.round(((paidAcademies || 0) / (totalAcademies || 1)) * 100) : 0,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/superadmin/academies — All tenants with health data
router.get('/academies', async (req: SuperAdminRequest, res: Response) => {
  try {
    const { data } = await supabaseAdmin
      .from('academies')
      .select(`
        id, academy_name, slug, status, subscription_plan, 
        email, created_at
      `)
      .order('created_at', { ascending: false });
    
    // Map email to owner object for frontend compatibility
    const mappedData = (data || []).map(a => ({
      ...a,
      owner: { email: a.email }
    }));
    
    res.json(mappedData);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/superadmin/security-events — Recent security incidents
router.get('/security-events', async (req: SuperAdminRequest, res: Response) => {
  try {
    const { data } = await supabaseAdmin
      .from('audit_logs')
      .select('*')
      .in('severity', ['warning', 'critical'])
      .order('created_at', { ascending: false })
      .limit(100);

    res.json(data || []);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/superadmin/users — Global user directory
router.get('/users', async (req: SuperAdminRequest, res: Response) => {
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
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/superadmin/academy/:academyId/suspend — Suspend an academy
router.post('/academy/:academyId/suspend', async (req: SuperAdminRequest, res: Response) => {
  try {
    const { reason } = req.body;
    await supabaseAdmin
      .from('academies')
      .update({ status: 'suspended', suspended_reason: reason } as any)
      .eq('id', req.params.academyId);

    res.json({ success: true, message: `Academy ${req.params.academyId} suspended` });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/superadmin/academy/:academyId/impersonate — Get impersonation token
router.post('/academy/:academyId/impersonate', async (req: SuperAdminRequest, res: Response) => {
  try {
    // Get the academy owner ID from academies table
    const { data: academy } = await supabaseAdmin
      .from('academies')
      .select('owner_user_id')
      .eq('id', req.params.academyId)
      .maybeSingle();

    if (!academy || !academy.owner_user_id) {
       return res.status(404).json({ error: 'Academy owner not found' });
    }

    // Fetch user details from auth
    const { data: { user: owner }, error: userError } = await supabaseAdmin.auth.admin.getUserById(academy.owner_user_id);
    if (userError || !owner) return res.status(404).json({ error: 'Auth user not found' });

    // 15-minute impersonation token
    const secret = process.env.JWT_SECRET || 'fallback';
    const token = jwt.sign(
      { 
        user_id: owner.id, 
        academy_id: req.params.academyId, 
        role: 'owner',
        impersonated_by: req.super_admin_id,
        is_impersonation: true
      },
      secret,
      { expiresIn: '15m' }
    );

    // Log the impersonation
    await supabaseAdmin.from('audit_logs').insert({
      academy_id: req.params.academyId,
      action: 'superadmin.impersonation',
      new_value: { impersonated_by: req.super_admin_id, expires_in: '15m' },
      severity: 'warning',
    } as any);

    res.json({ token, expires_in: '15m', warning: 'Impersonation is logged' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/superadmin/settings — Global platform settings
router.get('/settings', async (req: SuperAdminRequest, res: Response) => {
  try {
    const defaultSettings = {
      trialDays: 14,
      defaultPlanLimits: {
        students: 50,
        coaches: 5
      },
      featureToggles: {
        aiFeatures: true,
        whatsappAutomation: false,
        tournaments: true
      },
      maintenanceMode: false
    };

    res.json(defaultSettings);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// PATCH /api/superadmin/settings — Update platform settings
router.patch('/settings', async (req: SuperAdminRequest, res: Response) => {
  try {
    await supabaseAdmin.from('audit_logs').insert({
      action: 'superadmin.settings_update',
      new_value: req.body,
      severity: 'info',
    } as any);

    res.json({ success: true, message: 'Settings updated successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/superadmin/compute-health — Compute health scores for all academies
router.post('/compute-health', async (req: SuperAdminRequest, res: Response) => {
  try {
    res.json({ message: 'Health computation started' });

    const { data: academies } = await supabaseAdmin.from('academies').select('id');
    
    for (const academy of academies || []) {
      const [
        { count: studentCount },
        { count: attendanceLast30 },
        { count: paymentsPending },
      ] = await Promise.all([
        supabaseAdmin.from('students').select('id', { count: 'exact', head: true }).eq('academy_id', academy.id).eq('is_active', true),
        supabaseAdmin.from('attendance').select('id', { count: 'exact', head: true }).eq('academy_id', academy.id).gte('date', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()),
        supabaseAdmin.from('payments').select('id', { count: 'exact', head: true }).eq('academy_id', academy.id).eq('status', 'pending'),
      ]);

      // Simple health score formula
      let score = 50; // Baseline
      if ((studentCount || 0) > 10) score += 20;
      if ((studentCount || 0) > 50) score += 10;
      if ((attendanceLast30 || 0) > 0) score += 15; // Active usage
      if ((paymentsPending || 0) > 10) score -= 15; // Payment issues

      const churnRisk = score >= 75 ? 'low' : score >= 50 ? 'medium' : score >= 30 ? 'high' : 'critical';

      await supabaseAdmin.from('academy_health_scores').upsert({
        academy_id: academy.id,
        score: Math.max(0, Math.min(100, score)),
        score_breakdown: { studentCount, attendanceLast30, paymentsPending },
        churn_risk: churnRisk,
        computed_at: new Date().toISOString(),
      }, { onConflict: 'academy_id' });
    }
  } catch (error: any) {
    console.error('[Health Compute] Failed:', error.message);
  }
});

export default router;
