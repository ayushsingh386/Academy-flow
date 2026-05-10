import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import { sendSuccess, sendError } from '../utils/response';
import { z } from 'zod';

const router = Router();

// ── VALIDATION SCHEMAS ──
const TournamentSchema = z.object({
  name: z.string().min(2).max(255),
  date: z.string(), // ISO date
  location: z.string().max(255).optional(),
  type: z.enum(['INTERNAL', 'EXTERNAL']).default('INTERNAL'),
  status: z.enum(['UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED']).default('UPCOMING'),
  notes: z.string().optional(),
});

const RegistrationSchema = z.object({
  student_id: z.string().uuid(),
  result: z.string().optional(),
  certificate_url: z.string().url().optional().or(z.literal('')),
});

// GET all tournaments
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('tournaments')
      .select('*')
      .eq('academy_id', academyId)
      .order('date', { ascending: false });

    if (error) throw error;
    sendSuccess(res, data, 'Tournaments retrieved successfully');
  } catch (err: any) {
    console.error('[Tournaments GET Error]', err);
    sendError(res, err.message, 500);
  }
});

// CREATE tournament
router.post('/', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const validation = TournamentSchema.safeParse(req.body);
    if (!validation.success) {
      return sendError(res, validation.error.issues[0].message, 400);
    }

    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('tournaments')
      .insert([{ ...validation.data, academy_id: academyId }])
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Tournament created successfully', 201);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// UPDATE tournament
router.put('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const validation = TournamentSchema.partial().safeParse(req.body);
    if (!validation.success) {
      return sendError(res, validation.error.issues[0].message, 400);
    }

    const { data, error } = await req.supabase!
      .from('tournaments')
      .update(validation.data)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Tournament updated successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// DELETE tournament
router.delete('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { error } = await req.supabase!
      .from('tournaments')
      .delete()
      .match({ id, academy_id: academyId });

    if (error) throw error;
    sendSuccess(res, null, 'Tournament deleted successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// ── REGISTRATIONS ──

// GET registrations for a tournament
router.get('/:id/registrations', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id: tournament_id } = req.params;
    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('tournament_registrations')
      .select('*, students(name, email, phone)')
      .match({ tournament_id, academy_id: academyId });

    if (error) throw error;
    sendSuccess(res, data, 'Registrations retrieved successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// REGISTER student for tournament
router.post('/:id/register', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { id: tournament_id } = req.params;
    const validation = RegistrationSchema.safeParse(req.body);
    if (!validation.success) {
      return sendError(res, validation.error.issues[0].message, 400);
    }

    const { academyId } = req;
    const { data, error } = await req.supabase!
      .from('tournament_registrations')
      .insert([{ 
        ...validation.data, 
        tournament_id, 
        academy_id: academyId 
      }])
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Student registered successfully', 201);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

// UPDATE registration (result/certificate)
router.put('/registrations/:regId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { regId } = req.params;
    const { academyId } = req;
    const validation = RegistrationSchema.partial().safeParse(req.body);
    if (!validation.success) {
      return sendError(res, validation.error.issues[0].message, 400);
    }

    const { data, error } = await req.supabase!
      .from('tournament_registrations')
      .update(validation.data)
      .match({ id: regId, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Registration updated successfully');
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;

