import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import { computeCoachAnalytics } from '../services/coachAnalyticsService';
import { supabase } from '../config/supabase';
import { format, subMonths } from 'date-fns';
import jwt from 'jsonwebtoken';

const router = Router();

// GET /api/demo-analytics/overview
router.get('/overview', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const period = (req.query.period as string) || format(new Date(), 'yyyy-MM');
    const [year, month] = period.split('-').map(Number);
    const periodStart = new Date(year, month - 1, 1).toISOString();
    const periodEnd = new Date(year, month, 0, 23, 59, 59).toISOString();

    const [{ data: demos }, { data: coachSnaps }] = await Promise.all([
      supabase.from('demo_sessions').select('status, demo_outcome, scheduled_at, coach_id')
        .eq('academy_id', req.academyId as string)
        .gte('scheduled_at', periodStart).lte('scheduled_at', periodEnd),
      supabase.from('coach_analytics_snapshots')
        .select('*, coaches!coach_id(name, full_name)')
        .eq('academy_id', req.academyId as string).eq('period', period),
    ]);

    const total = demos?.length || 0;
    const completed = demos?.filter((d: any) => d.status === 'completed').length || 0;
    const converted = demos?.filter((d: any) => d.demo_outcome === 'enrolled').length || 0;
    const noShows = demos?.filter((d: any) => d.status === 'no_show').length || 0;

    // Best hours from converted demos
    const hourMap: Record<number, number> = {};
    demos?.filter((d: any) => d.demo_outcome === 'enrolled').forEach((d: any) => {
      const h = new Date(d.scheduled_at).getHours();
      hourMap[h] = (hourMap[h] || 0) + 1;
    });

    res.json({
      success: true,
      data: {
        period,
        funnel: {
          total_demos: total, completed, converted, no_shows: noShows,
          conversion_rate: completed > 0 ? Math.round(converted / completed * 100) : 0,
          no_show_rate: total > 0 ? Math.round(noShows / total * 100) : 0,
        },
        best_hours: Object.entries(hourMap)
          .sort((a,b) => b[1]-a[1]).slice(0,5)
          .map(([hour, count]) => ({ hour: parseInt(hour), conversions: count })),
        coach_leaderboard: (coachSnaps || []).map((s: any) => ({
          coach_name: s.coaches?.name || s.coaches?.full_name,
          demos_completed: s.demos_completed,
          conversion_rate: s.conversion_rate,
          avg_rating: s.avg_parent_rating,
          retention_rate: s.retention_rate,
        })).sort((a: any, b: any) => b.conversion_rate - a.conversion_rate),
      }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/demo-analytics/coach/:coachId - Last 4 months + upcoming demos
router.get('/coach/:coachId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userRole = (req.user as any)?.role?.toLowerCase() || '';
    if (userRole === 'coach' && req.params.coachId !== (req.user as any)?.id) {
      return res.status(403).json({ success: false, error: 'You can only view your own analytics' });
    }

    const periods = [0,1,2,3].map(i => format(subMonths(new Date(), i), 'yyyy-MM'));

    const [{ data: snapshots }, { data: upcoming }] = await Promise.all([
      supabase.from('coach_analytics_snapshots').select('*')
        .eq('coach_id', req.params.coachId).eq('academy_id', req.academyId as string)
        .in('period', periods).order('period', { ascending: false }),
      supabase.from('demo_sessions')
        .select('id, scheduled_at, student_name, student_current_level, status, meeting_link')
        .eq('coach_id', req.params.coachId).eq('academy_id', req.academyId as string)
        .eq('status', 'scheduled').gte('scheduled_at', new Date().toISOString())
        .order('scheduled_at').limit(10),
    ]);

    res.json({ success: true, data: { monthly_snapshots: snapshots || [], upcoming_demos: upcoming || [] } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/demo-analytics/coach/:coachId/recompute - On-demand analytics refresh
router.post('/coach/:coachId/recompute', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const period = req.body.period || format(new Date(), 'yyyy-MM');
    
    // Background task to compute, respond immediately
    computeCoachAnalytics(req.params.coachId as string, req.academyId as string, period as string)
      .catch(err => console.error('[Analytics] Recompute failed:', err.message));
      
    res.json({ success: true, message: 'Recomputing analytics', period });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/demo-analytics/feedback-link/:demoId - Generate tokenized feedback link
router.get('/feedback-link/:demoId', requireAuth, requireRole('COACH'), async (req: AuthRequest, res: Response) => {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing");
    }

    const token = jwt.sign(
      { demo_id: req.params.demoId, academy_id: req.academyId, type: 'demo_feedback' },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    const link = `https://${req.hostname}/demo-feedback?token=${token}`;
    res.json({ success: true, data: { feedback_link: link, expires_in: '7 days' } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/demo-analytics/feedback/submit - Parent submits feedback (no auth)
router.post('/feedback/submit', async (req, res) => {
  try {
    const { token, parent_rating, parent_liked, parent_concerns, would_enroll } = req.body;

    if (!token) return res.status(400).json({ success: false, error: 'Token is required' });

    let payload: any;
    try {
      if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET missing");
      payload = jwt.verify(token, process.env.JWT_SECRET);
      if (payload.type !== 'demo_feedback') throw new Error('Invalid token type');
    } catch {
      return res.status(401).json({ success: false, error: 'Invalid or expired feedback link' });
    }

    // Get demo to find coach_id
    const { data: demo } = await supabase
      .from('demo_sessions').select('coach_id, lead_id')
      .eq('id', payload.demo_id).single();

    if (!demo) return res.status(404).json({ success: false, error: 'Demo not found' });

    await supabase.from('demo_feedback').upsert({
      academy_id: payload.academy_id,
      demo_id: payload.demo_id,
      coach_id: demo.coach_id,
      lead_id: demo.lead_id,
      parent_rating,
      parent_liked,
      parent_concerns,
      would_enroll,
      parent_submitted_at: new Date().toISOString(),
    }, { onConflict: 'demo_id' });

    res.json({ success: true, message: 'Thank you for your feedback!' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
