import express from 'express';
import { requireAuth, requireRole, AuthRequest } from '../middleware/auth';
import { triggerDemoWhatsApp } from '../utils/whatsapp';
import { sendSuccess, sendError } from '../utils/response';
import { AutomationService } from '../services/automation-service';

const router = express.Router();
let automationService: AutomationService;

router.post('/', requireAuth, requireRole(['Admin', 'Sales Person']), async (req: AuthRequest, res) => {
  try {
    const { lead_id, coach_id, demo_time, demo_link, notes } = req.body;
    const { academyId } = req;
    if (!lead_id || !coach_id || !demo_time) return sendError(res, 'Missing fields', 400);

    const { data: conflict } = await req.supabase!
      .from('demos')
      .select('id')
      .match({ coach_id, demo_time, status: 'SCHEDULED', academy_id: academyId })
      .maybeSingle();

    if (conflict) return sendError(res, 'Coach busy at this time', 400);

    const { data, error } = await req.supabase!
      .from('demos')
      .insert([{ lead_id, coach_id, demo_time, demo_link, notes, academy_id: academyId }])
      .select().single();

    if (error) throw error;

    if (!automationService) automationService = new AutomationService(req.supabase!);
    await automationService.trigger(academyId as string, 'demo_scheduled', lead_id, {
      description: `Demo scheduled for ${new Date(demo_time).toLocaleString()}`
    });

    triggerDemoWhatsApp(data.id, 'NEW_LEAD').catch(() => {});
    sendSuccess(res, data, 'Scheduled', 201);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { academyId } = req;
    const { lead_id } = req.query;
    let query = req.supabase!.from('demos')
      .select('*, leads(student_name, phone), coaches(name)')
      .eq('academy_id', academyId);
    if (lead_id) query = query.eq('lead_id', lead_id as string);
    const { data, error } = await query;
    if (error) throw error;
    sendSuccess(res, data);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

router.patch('/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    const { data, error } = await req.supabase!.from('demos')
      .update({ status: status?.toUpperCase(), notes, updated_at: new Date().toISOString() })
      .match({ id, academy_id: req.academyId }).select().single();
    if (error) throw error;
    sendSuccess(res, data);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

router.patch('/:id/reschedule', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { demo_time, demo_link } = req.body;
    const { academyId } = req;

    const { data: current } = await req.supabase!.from('demos').select('coach_id').match({ id, academy_id: academyId }).single();
    if (!current) return sendError(res, 'Not found', 404);

    const { data: conflict } = await req.supabase!.from('demos')
      .select('id').match({ coach_id: current.coach_id, demo_time, status: 'SCHEDULED', academy_id: academyId }).neq('id', id).maybeSingle();
    if (conflict) return sendError(res, 'Conflict', 400);

    const { data, error } = await req.supabase!.from('demos')
      .update({ demo_time, demo_link, reminder_sent: false, updated_at: new Date().toISOString() })
      .match({ id, academy_id: academyId }).select().single();
    if (error) throw error;
    sendSuccess(res, data);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

router.post('/:id/feedback', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { skill_level, interest_level, recommendation, conversion_probability } = req.body;
    const { academyId } = req;

    const { data: demo, error } = await req.supabase!.from('demos')
      .update({
        status: 'COMPLETED',
        feedback_skill_level: skill_level,
        feedback_interest_level: interest_level,
        feedback_conversion_probability: conversion_probability,
        updated_at: new Date().toISOString()
      }).match({ id, academy_id: academyId }).select().single();
    if (error) throw error;

    if (!automationService) automationService = new AutomationService(req.supabase!);
    await automationService.trigger(academyId as string, 'demo_completed', demo.lead_id, {
      description: `Demo completed with probability ${conversion_probability}%`
    });

    if (conversion_probability > 50) {
      await req.supabase!.from('leads').update({ stage: 'DEMO_COMPLETED' }).match({ id: demo.lead_id, academy_id: academyId });
    }
    sendSuccess(res, demo);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

router.post('/:id/convert', requireAuth, requireRole(['Admin']), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { decision } = req.body;
    const { data: demo, error } = await req.supabase!.from('demos')
      .update({ feedback_conversion_decision: decision, updated_at: new Date().toISOString() })
      .match({ id, academy_id: req.academyId }).select().single();
    if (error) throw error;

    const stage = decision === 'CONVERTED' ? 'CONVERTED' : 'LOST';
    await req.supabase!.from('leads').update({ stage }).match({ id: demo.lead_id, academy_id: req.academyId });
    sendSuccess(res, demo);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

router.delete('/:id', requireAuth, requireRole(['Admin']), async (req: AuthRequest, res) => {
  try {
    const { error } = await req.supabase!.from('demos').delete().match({ id: req.params.id, academy_id: req.academyId });
    if (error) throw error;
    sendSuccess(res, null);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

export default router;

