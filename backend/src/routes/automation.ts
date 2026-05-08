import express, { Response } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';

const router = express.Router();

// GET /automation/rules - List rules for the tenant
router.get('/rules', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('automation_rules')
      .select('*')
      .eq('academy_id', academyId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    sendSuccess(res, data, 'Automation rules retrieved');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// POST /automation/rules - Create or update a rule
router.post('/rules', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { id, ...ruleData } = req.body;
    
    // Construct valid record
    const record: any = {
      ...ruleData,
      academy_id: academyId,
      updated_at: new Date().toISOString()
    };

    // Ensure name is present to avoid not-null constraint violation
    if (!record.name || record.name.trim() === '') {
      record.name = `${record.trigger_event || 'New Rule'} - ${new Date().toLocaleDateString()}`;
    }

    // Only include ID if it's a valid string (for updates)
    if (id && typeof id === 'string' && id.trim() !== '') {
      record.id = id;
    }
    
    console.log('[Automation Rule Create/Update]', { academyId, record });

    const { data, error } = await req.supabase!
      .from('automation_rules')
      .upsert(record)
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Automation rule saved successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// PUT /automation/rules/:id - Update a rule
router.put('/rules/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { id } = req.params;
    const ruleData = req.body;

    // Ensure name is present to avoid not-null constraint violation
    const updates: any = {
      ...ruleData,
      updated_at: new Date().toISOString()
    };

    if (!updates.name || updates.name.trim() === '') {
      // Don't overwrite if it's already there but just missing from this update
      // but in PUT we usually get the full object
      delete updates.name; 
    }

    const { data, error } = await req.supabase!
      .from('automation_rules')
      .update(updates)
      .eq('id', id)
      .eq('academy_id', academyId)
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Automation rule updated successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// DELETE /automation/rules/:id - Delete a rule
router.delete('/rules/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { id } = req.params;

    const { error } = await req.supabase!
      .from('automation_rules')
      .delete()
      .eq('id', id)
      .eq('academy_id', academyId);

    if (error) throw error;
    sendSuccess(res, null, 'Automation rule deleted successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// GET /leads/activity/:id - Get activity logs for a lead
router.get('/activity/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;

    const { data, error } = await req.supabase!
      .from('lead_activities')
      .select('*')
      .eq('lead_id', id)
      .eq('academy_id', academyId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    sendSuccess(res, data, 'Lead activity logs retrieved');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// GET /automation/logs - Get execution logs
router.get('/logs', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('automation_logs')
      .select('*, automation_rules(name), leads(student_name)')
      .eq('academy_id', academyId)
      .order('executed_at', { ascending: false })
      .limit(50);

    if (error) throw error;
    sendSuccess(res, data, 'Automation logs retrieved');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;
