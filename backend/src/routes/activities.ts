import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';
import { SupabaseClient } from '@supabase/supabase-js';

import { z } from 'zod';
import { fromError } from 'zod-validation-error';

const router = Router();

// Validation Schemas
const NoteSchema = z.object({
  lead_id: z.string().uuid(),
  content: z.string().min(1, "Note content cannot be empty")
});

const CallSchema = z.object({
  lead_id: z.string().uuid(),
  call_notes: z.string().optional()
});

/**
 * Standardizes error responses and prevents sensitive data leakage
 */
function handleRouteError(res: Response, err: unknown, context: string) {
  const message = err instanceof Error ? err.message : 'Internal Server Error';
  console.error(`[Activities ${context}]`, message);
  
  // Scrutinize error to decide if it's safe for client
  const isSafe = err instanceof Error && !message.includes('supabase');
  sendError(res, isSafe ? message : `An error occurred while processing ${context.toLowerCase()}`, 500);
}

// Central utility to track contacting a lead
export async function trackActivity(supabase: SupabaseClient, academyId: string, leadId: string, type: string, content: string, userId?: string) {
  // 1. Create activity record
  const { error: insertError } = await supabase
    .from('lead_activities')
    .insert({
      lead_id: leadId,
      academy_id: academyId,
      activity_type: type,
      content,
      created_by: userId
    });

  if (insertError) throw insertError;

  // 2. Update last_contacted_at on the lead
  const { error: updateError } = await supabase
    .from('leads')
    .update({ 
       last_contacted_at: new Date().toISOString(),
       updated_at: new Date().toISOString()
    })
    .match({ id: leadId, academy_id: academyId });
  
  if (updateError) throw updateError;
}

// Log a Note
router.post('/note', requireAuth, async (req: AuthRequest, res: Response) => {
  const { academyId, user } = req;
  
  try {
    const validated = NoteSchema.safeParse(req.body);
    if (!validated.success) {
      return sendError(res, fromError(validated.error).toString(), 400);
    }
    const { lead_id, content } = validated.data;

    // Audit check: Verify lead belongs to academy
    const { data: lead } = await req.supabase!
      .from('leads')
      .select('id')
      .match({ id: lead_id, academy_id: academyId })
      .single();
    
    if (!lead) return sendError(res, 'Lead not found or access denied', 404);

    await trackActivity(req.supabase!, academyId as string, lead_id, 'NOTE', content, user?.id);
    sendSuccess(res, null, 'Note added successfully');
  } catch (err: unknown) {
    handleRouteError(res, err, 'POST_NOTE');
  }
});

// Log a Call
router.post('/call', requireAuth, async (req: AuthRequest, res: Response) => {
  const { academyId, user } = req;

  try {
    const validated = CallSchema.safeParse(req.body);
    if (!validated.success) {
      return sendError(res, fromError(validated.error).toString(), 400);
    }
    const { lead_id, call_notes } = validated.data;

    // Audit check: Verify lead belongs to academy
    const { data: lead } = await req.supabase!
      .from('leads')
      .select('id')
      .match({ id: lead_id, academy_id: academyId })
      .single();
    
    if (!lead) return sendError(res, 'Lead not found or access denied', 404);

    await trackActivity(req.supabase!, academyId as string, lead_id, 'CALL', call_notes || 'Call logged', user?.id);
    sendSuccess(res, null, 'Call logged successfully');
  } catch (err: unknown) {
    handleRouteError(res, err, 'POST_CALL');
  }
});

// Get Activities for a lead
router.get('/:lead_id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { lead_id } = req.params;
    const { academyId } = req;
    if (!lead_id || lead_id === 'undefined') return sendError(res, "Invalid Lead ID provided", 400);

    // Secure retrieval: Ensure lead belongs to academy first
    const { data: lead } = await req.supabase!
      .from('leads')
      .select('id')
      .match({ id: lead_id, academy_id: academyId })
      .single();

    if (!lead) return sendError(res, "Lead not found or access denied", 404);

    const { data, error } = await req.supabase!
      .from('lead_activities')
      .select('*')
      .eq('lead_id', lead_id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    sendSuccess(res, data, 'Activities retrieved successfully');
  } catch (err: unknown) {
    handleRouteError(res, err, 'GET_ACTIVITIES');
  }
});

export default router;

