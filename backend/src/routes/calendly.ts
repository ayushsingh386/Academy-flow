import crypto from 'crypto';
import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';
import { supabase as globalSupabase } from '../config/supabase';

const router = Router();

/**
 * GET /api/calendly/config
 * Retrieves Calendly configuration details for the logged-in user's academy or coach profile
 */
router.get('/config', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId, role, user } = req;
    
    // 1. Get Academy org URL
    const { data: academy } = await req.supabase!
      .from('academies')
      .select('calendly_org_url')
      .eq('id', academyId)
      .maybeSingle();
      
    // 2. Get Coach URL if role is Coach
    let coachLink = '';
    if (role === 'Coach' && user?.id) {
      // Find coach matching user's email or username
      const { data: coach } = await req.supabase!
        .from('coaches')
        .select('calendly_link')
        .eq('email', (user as any).email || '')
        .maybeSingle();
      if (coach) {
        coachLink = coach.calendly_link || '';
      }
    }

    sendSuccess(res, {
      calendly_org_url: academy?.calendly_org_url || '',
      calendly_link: coachLink
    });
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

/**
 * PUT /api/calendly/config
 * Updates the Calendly configuration link
 */
router.put('/config', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId, role, user } = req;
    const { calendly_org_url, calendly_link } = req.body;

    if (role === 'Owner' || role === 'Admin') {
      // Update academy-wide link
      const { error } = await req.supabase!
        .from('academies')
        .update({ calendly_org_url })
        .eq('id', academyId);
      if (error) throw error;
    }

    if (role === 'Coach' && user?.id) {
      // Find coach and update personal link
      const { data: coach } = await req.supabase!
        .from('coaches')
        .select('id')
        .eq('email', (user as any).email || '')
        .maybeSingle();

      if (coach) {
        const { error: coachErr } = await req.supabase!
          .from('coaches')
          .update({ calendly_link })
          .eq('id', coach.id);
        if (coachErr) throw coachErr;
      }
      
      // Also update in staff table
      await req.supabase!
        .from('staff')
        .update({ calendly_link })
        .eq('email', (user as any).email || '');
    }

    sendSuccess(res, null, 'Calendly configuration saved');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

/**
 * POST /api/calendly/webhook
 * Public webhook receiver. Receives notifications from Calendly when events are created or canceled.
 * multitenant: requires ?academy_id=UUID in webhook url query string
 */
router.post('/webhook', async (req: any, res: Response) => {
  try {
    const academyId = req.query.academy_id;
    if (!academyId) {
      return sendError(res, 'Missing academy_id parameter in webhook query', 400);
    }

    // Validate that the academy actually exists to prevent spoofing
    const { data: academyExists } = await globalSupabase
      .from('academies')
      .select('id')
      .eq('id', academyId)
      .maybeSingle();

    if (!academyExists) {
      return sendError(res, 'Invalid academy_id parameter', 400);
    }

    // Calendly webhook signature verification (if secret configured)
    const signatureHeader = req.headers['calendly-webhook-signature'];
    const calendlySecret = process.env.CALENDLY_WEBHOOK_SIGNATURE_KEY;
    if (calendlySecret && signatureHeader) {
      const parts = signatureHeader.split(',');
      const tPart = parts.find((p: string) => p.trim().startsWith('t='));
      const v1Part = parts.find((p: string) => p.trim().startsWith('v1='));
      if (tPart && v1Part) {
        const timestamp = tPart.split('=')[1];
        const signature = v1Part.split('=')[1];
        const hmac = crypto.createHmac('sha256', calendlySecret);
        hmac.update(`${timestamp}.${JSON.stringify(req.body)}`);
        const expectedSignature = hmac.digest('hex');
        if (expectedSignature !== signature) {
          return sendError(res, 'Invalid Calendly signature', 401);
        }
      } else {
        return sendError(res, 'Invalid Calendly signature header format', 401);
      }
    }

    const { event, payload } = req.body;
    if (!event || !payload) {
      return sendError(res, 'Invalid webhook payload structure', 400);
    }

    console.log(`[Calendly Webhook] Event: ${event} for Academy: ${academyId}`);

    // Parse webhook payload helper
    const hostEmail = payload.scheduled_event?.event_memberships?.[0]?.user_email || 
                      payload.event_memberships?.[0]?.user_email || 
                      payload.host_email || 
                      payload.user_email;
                      
    const inviteeEmail = payload.email || payload.invitee_email || payload.invitee?.email;
    const inviteeName = payload.name || payload.invitee_name || payload.invitee?.name || 'Parent';
    const inviteePhone = payload.text_reminder_number || payload.phone || payload.invitee_phone || 'N/A';
    const startTime = payload.scheduled_event?.start_time || payload.start_time || payload.event_start_time;
    const meetingLink = payload.scheduled_event?.location?.join_url || 
                        payload.scheduled_event?.location?.location || 
                        payload.location || 
                        payload.demo_link;
                        
    const eventUuid = payload.scheduled_event?.uri || payload.event;
    const inviteeUuid = payload.uri || payload.invitee;

    // Use globalSupabase service role for public webhook database operations
    if (event === 'invitee.created') {
      if (!inviteeEmail) {
        return sendError(res, 'Missing invitee email', 400);
      }

      // 1. Find assigned coach
      let coachId: string | null = null;
      if (hostEmail) {
        const { data: coach } = await globalSupabase
          .from('coaches')
          .select('id')
          .eq('email', hostEmail)
          .eq('academy_id', academyId)
          .maybeSingle();
        coachId = coach?.id || null;
      }
      
      if (!coachId) {
        // Fallback to first coach in academy
        const { data: firstCoach } = await globalSupabase
          .from('coaches')
          .select('id')
          .eq('academy_id', academyId)
          .limit(1)
          .maybeSingle();
        coachId = firstCoach?.id || null;
      }

      if (!coachId) {
        return sendError(res, 'No coaches configured for this academy to host trials', 400);
      }

      // Parse custom answers for Student Name
      let studentName = 'Student';
      const qnas = payload.questions_and_answers || [];
      const studentNameQ = qnas.find((q: any) => 
        q.question.toLowerCase().includes('student name') || 
        q.question.toLowerCase().includes('child name')
      );
      if (studentNameQ && studentNameQ.answer) {
        studentName = studentNameQ.answer;
      }

      // 2. Find or create lead
      let { data: lead } = await globalSupabase
        .from('leads')
        .select('id')
        .eq('academy_id', academyId)
        .or(`email.eq.${inviteeEmail},phone.eq.${inviteePhone}`)
        .limit(1)
        .maybeSingle();

      if (!lead) {
        const { data: newLead, error: leadErr } = await globalSupabase
          .from('leads')
          .insert([{
            academy_id: academyId,
            parent_name: inviteeName,
            student_name: studentName,
            email: inviteeEmail,
            phone: inviteePhone,
            stage: 'DEMO_SCHEDULED',
            source: 'Calendly'
          }])
          .select('id')
          .single();
        if (leadErr) throw leadErr;
        lead = newLead;
      } else {
        // Update existing lead stage
        await globalSupabase
          .from('leads')
          .update({ stage: 'DEMO_SCHEDULED' })
          .eq('id', lead.id);
      }

      // 3. Upsert demo record
      const demoRecord = {
        academy_id: academyId,
        lead_id: lead.id,
        coach_id: coachId,
        demo_time: startTime || new Date().toISOString(),
        demo_link: meetingLink || '',
        status: 'SCHEDULED',
        calendly_event_uuid: eventUuid,
        calendly_invitee_uuid: inviteeUuid,
        notes: 'Scheduled via Calendly widget'
      };

      let existingDemoId = null;
      if (inviteeUuid) {
        const { data: existingDemo } = await globalSupabase
          .from('demos')
          .select('id')
          .eq('calendly_invitee_uuid', inviteeUuid)
          .maybeSingle();
        if (existingDemo) existingDemoId = existingDemo.id;
      }

      if (existingDemoId) {
        await globalSupabase
          .from('demos')
          .update(demoRecord)
          .eq('id', existingDemoId);
      } else {
        await globalSupabase
          .from('demos')
          .insert([demoRecord]);
      }

      // 4. Log activity
      await globalSupabase
        .from('lead_activities')
        .insert([{
          lead_id: lead.id,
          activity_type: 'STAGE_CHANGE',
          content: `Demo scheduled via Calendly. Host Email: ${hostEmail || 'N/A'}`
        }]);

      return sendSuccess(res, null, 'Demo session created successfully');
    }

    if (event === 'invitee.canceled') {
      if (!inviteeUuid) {
        return sendError(res, 'Missing invitee identifier', 400);
      }

      // Find demo
      const { data: demo } = await globalSupabase
        .from('demos')
        .select('id, lead_id')
        .eq('calendly_invitee_uuid', inviteeUuid)
        .maybeSingle();

      if (demo) {
        // Update demo status
        await globalSupabase
          .from('demos')
          .update({ status: 'CANCELLED' })
          .eq('id', demo.id);

        // Log cancellation activity
        await globalSupabase
          .from('lead_activities')
          .insert([{
            lead_id: demo.lead_id,
            activity_type: 'NOTE',
            content: 'Demo session canceled via Calendly webhook'
          }]);
          
        return sendSuccess(res, null, 'Demo canceled successfully');
      } else {
        return sendSuccess(res, null, 'Cancellation hook completed (no matching local demo found)');
      }
    }

    sendSuccess(res, null, 'Event ignored');
  } catch (err: any) {
    console.error('[Calendly Webhook Error]', err);
    sendError(res, err.message, 500);
  }
});

export default router;
