import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';
import { z } from 'zod';

const router = Router();

// ── VALIDATION SCHEMAS ──
const CoachPaymentSchema = z.object({
  coach_id: z.string().uuid(),
  amount: z.number().positive(),
  payment_date: z.string(), // ISO date
  status: z.enum(['PENDING', 'COMPLETED', 'FAILED', 'REFUNDED', 'OVERDUE']).default('COMPLETED'),
  notes: z.string().optional(),
});

// GET all coach payments
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('coach_payments')
      .select('*, coaches(name, email)')
      .eq('academy_id', academyId)
      .order('payment_date', { ascending: false });

    if (error) throw error;
    sendSuccess(res, data, 'Coach payments retrieved successfully');
  } catch (err: any) {
    console.error('[Coach Payments GET Error]', err);
    sendError(res, err.message, 500);
  }
});

// GET payments for a specific coach
router.get('/coach/:coachId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { coachId } = req.params;
    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('coach_payments')
      .select('*')
      .match({ coach_id: coachId, academy_id: academyId })
      .order('payment_date', { ascending: false });

    if (error) throw error;
    sendSuccess(res, data, 'Coach payments retrieved successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// CREATE coach payment
router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const validation = CoachPaymentSchema.safeParse(req.body);
    if (!validation.success) {
      return sendError(res, validation.error.issues[0].message, 400);
    }

    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('coach_payments')
      .insert([{ ...validation.data, academy_id: academyId }])
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Coach payment recorded successfully', 201);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// UPDATE coach payment
router.put('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const validation = CoachPaymentSchema.partial().safeParse(req.body);
    if (!validation.success) {
      return sendError(res, validation.error.issues[0].message, 400);
    }

    const { data, error } = await req.supabase!
      .from('coach_payments')
      .update(validation.data)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Coach payment updated successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// DELETE coach payment
router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { error } = await req.supabase!
      .from('coach_payments')
      .delete()
      .match({ id, academy_id: academyId });

    if (error) throw error;
    sendSuccess(res, null, 'Coach payment record deleted successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;

