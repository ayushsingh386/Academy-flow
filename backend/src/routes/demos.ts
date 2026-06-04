import express from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import { triggerDemoWhatsApp, sendAdminNotification } from '../utils/whatsapp';
import { sendSuccess, sendError } from '../utils/response';
import { AutomationService } from '../services/automation-service';
import { SupabaseClient } from '@supabase/supabase-js';

const router = express.Router();
let automationService: AutomationService;

async function validateBooking(supabase: SupabaseClient, coachId: string, academyId: string, demoTime: string, excludeDemoId?: string) {
  const demoDate = new Date(demoTime);
  const demoDurationMins = 30; // Standard demo duration
  const demoEnd = new Date(demoDate.getTime() + demoDurationMins * 60000);
  
  const dayOfWeek = demoDate.getDay();
  const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dayOfWeek];
  const shortDayName = dayName.slice(0, 3);

  // Helper to convert Date to HH:mm:ss for DB comparison
  const toTimeString = (date: Date) => {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:00`;
  };
  
  const demoStartStr = toTimeString(demoDate);
  const demoEndStr = toTimeString(demoEnd);

  // 0. Global Status
  const { data: coach } = await supabase.from('coaches').select('availability_status').match({ id: coachId, academy_id: academyId }).single();
  if (coach && (coach.availability_status === 'Not Available' || coach.availability_status === 'Class')) {
    return { valid: false, reason: `Coach is currently marked as "${coach.availability_status}".` };
  }

  // 1. Absence Conflicts
  const dateOnly = demoDate.toISOString().split('T')[0];
  const { data: absence } = await supabase.from('coach_absences').select('id').match({ coach_id: coachId, absence_date: dateOnly, academy_id: academyId }).maybeSingle();
  if (absence) return { valid: false, reason: 'Coach has reported absence for this date.' };

  // 2. Availability Grid
  const { data: availability } = await supabase
    .from('coach_availability')
    .select('start_time, end_time, is_available, is_class')
    .match({ coach_id: coachId, day_of_week: dayOfWeek, academy_id: academyId, is_available: true });

  const isAvailable = (availability || []).some(slot => {
    return slot.start_time <= demoStartStr && slot.end_time >= demoEndStr && !slot.is_class;
  });

  if (!isAvailable) {
    return { valid: false, reason: 'Coach is not available in this time slot according to their schedule.' };
  }

  // 3. Batch Conflicts
  const { data: batches } = await supabase.from('batches').select('time_slot, days').match({ coach_id: coachId, academy_id: academyId, is_active: true });
  
  const classConflict = (batches || []).some((b: any) => {
    const isDayMatch = b.days?.includes(dayName) || (typeof b.time_slot === 'string' && b.time_slot.includes(shortDayName));
    if (!isDayMatch) return false;

    // Parse time_slot (e.g. "5:00 PM - 6:00 PM" or "17:00")
    const timeParts = (b.time_slot || '').split('-').map((t: string) => t.trim());
    const parseTime = (str: string) => {
      const match = str.toLowerCase().match(/(\d{1,2}):(\d{2})\s*(am|pm)?/);
      if (!match) return null;
      let h = parseInt(match[1], 10);
      const m = parseInt(match[2], 10);
      const ampm = match[3];
      if (ampm === 'pm' && h < 12) h += 12;
      if (ampm === 'am' && h === 12) h = 0;
      return h * 60 + m;
    };

    const batchStartMins = parseTime(timeParts[0]);
    if (batchStartMins === null) return false;

    // Assume 1 hour if end time not specified
    const batchEndMins = timeParts[1] ? parseTime(timeParts[1]) : batchStartMins + 60;
    if (batchEndMins === null) return batchStartMins + 60;

    const demoStartMins = demoDate.getHours() * 60 + demoDate.getMinutes();
    const demoEndMins = demoStartMins + 30;

    // Overlap check
    return (demoStartMins < batchEndMins) && (demoEndMins > batchStartMins);
  });

  if (classConflict) return { valid: false, reason: 'Coach already has a class scheduled during this time.' };

  // 4. Demo Conflicts
  const { data: existingDemos } = await supabase
    .from('demos')
    .select('id, demo_time')
    .match({ coach_id: coachId, status: 'SCHEDULED', academy_id: academyId });

  const demoConflict = (existingDemos || []).some(d => {
    if (excludeDemoId && d.id === excludeDemoId) return false;
    const existingStart = new Date(d.demo_time);
    const existingEnd = new Date(existingStart.getTime() + 30 * 60000);
    return (existingStart < demoEnd) && (existingEnd > demoDate);
  });

  if (demoConflict) return { valid: false, reason: 'Coach already has another demo scheduled at this time.' };

  return { valid: true };
}

router.post('/', requireAuth, requireRole('SALES'), async (req: AuthRequest, res) => {
  try {
    const { lead_id, coach_id, demo_time, demo_link, notes } = req.body;
    const { academyId } = req;
    if (!lead_id || !coach_id || !demo_time) return sendError(res, 'Missing fields', 400);

    const validation = await validateBooking(req.supabase!, coach_id, academyId as string, demo_time);
    if (!validation.valid) return sendError(res, validation.reason!, 400);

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
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message);
  }
});

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { academyId } = req;
    const { lead_id } = req.query;
    let query = req.supabase!.from('demos')
      .select('*, leads(student_name, phone, email, parent_name, stage), coaches(name)')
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

    if (status?.toUpperCase() === 'COMPLETED') {
      try {
        const { data: lead, error: leadError } = await req.supabase!
          .from('leads')
          .select('student_name, parent_name, phone')
          .eq('id', data.lead_id)
          .single();

        if (leadError) throw leadError;

        if (lead) {
          const { error: taskError } = await req.supabase!.from('tasks').insert([{
            academy_id: data.academy_id,
            title: `Call ${lead.parent_name} — Demo just completed`,
            description: `${lead.student_name}'s demo with coach just finished. Call ${lead.parent_name} on ${lead.phone} within 2 hours to close enrollment. Strike while warm.`,
            due_date: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
            lead_id: data.lead_id
          }]);
          if (taskError) throw taskError;

          const message = `✅ *Demo Completed — Call Now!*\n\n` +
            `Student: ${lead.student_name}\n` +
            `Parent: ${lead.parent_name}\n` +
            `📞 ${lead.phone}\n` +
            `⏰ Call within 2 hours — conversion rate drops sharply after that.\n\n` +
            `Open lead: https://academyflows.vercel.app/leads`;

          await sendAdminNotification(message);
        }
      } catch (sideEffectErr: unknown) {
        const sideEffectErrMsg = sideEffectErr instanceof Error ? sideEffectErr.message : String(sideEffectErr);
        console.error('[Demo Completion side-effect error]:', sideEffectErrMsg);
      }
    }

    sendSuccess(res, data);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

router.put('/:id', requireAuth, async (req: AuthRequest, res: any) => {
  try {
    const { id } = req.params;
    const { demo_time, demo_link, notes } = req.body;
    const { academyId } = req;

    const { data: current } = await req.supabase!.from('demos').select('coach_id').match({ id, academy_id: academyId }).single();
    if (!current) return sendError(res, 'Demo not found', 404);

    const validation = await validateBooking(req.supabase!, current.coach_id, academyId as string, demo_time, id as string);
    if (!validation.valid) return sendError(res, validation.reason!, 400);

    const { data, error } = await req.supabase!.from('demos')
      .update({ demo_time, demo_link, notes, reminder_sent: false, updated_at: new Date().toISOString() })
      .match({ id, academy_id: academyId }).select().single();
    if (error) throw error;
    sendSuccess(res, data, 'Updated');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    sendError(res, message);
  }
});

router.patch('/:id/reschedule', requireAuth, async (req: AuthRequest, res: any) => {
  try {
    const { id } = req.params;
    const { demo_time, demo_link } = req.body;
    const { academyId } = req;

    const { data: current } = await req.supabase!.from('demos').select('coach_id').match({ id, academy_id: academyId }).single();
    if (!current) return sendError(res, 'Demo not found', 404);

    const validation = await validateBooking(req.supabase!, current.coach_id, academyId as string, demo_time, id as string);
    if (!validation.valid) return sendError(res, validation.reason!, 400);

    const { data, error } = await req.supabase!.from('demos')
      .update({ demo_time, demo_link, reminder_sent: false, updated_at: new Date().toISOString() })
      .match({ id, academy_id: academyId }).select().single();
    if (error) throw error;
    sendSuccess(res, data, 'Rescheduled');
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

router.post('/:id/convert', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res) => {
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

router.delete('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const { error } = await req.supabase!.from('demos').delete().match({ id: req.params.id, academy_id: req.academyId });
    if (error) throw error;
    sendSuccess(res, null);
  } catch (err: any) {
    sendError(res, err.message);
  }
});

export default router;

