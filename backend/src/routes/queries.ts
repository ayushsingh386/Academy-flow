
import { Router, Response } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { sendSuccess, sendError, handleRouteError } from '../utils/response';

import { z } from 'zod';
import { fromZodError } from 'zod-validation-error';

const router = Router();

// Validation Schemas
const CreateQuerySchema = z.object({
  student_id: z.string().uuid(),
  subject: z.string().min(1, "Subject is required"),
  message: z.string().min(1, "Message is required")
});

const UpdateStatusSchema = z.object({
  status: z.enum(['OPEN', 'RESOLVED', 'CLOSED'])
});

/**
 * Standardizes error responses and prevents sensitive data leakage
 */
// handleRouteError moved to response.ts for global use

// GET all queries (Admin see all, Parent see only theirs)
router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { academyId, role } = req;
    
    let query = req.supabase!
      .from('parent_queries')
      .select('*, students(name)')
      .eq('academy_id', academyId)
      .order('created_at', { ascending: false });

    // If user is a parent, filter by their user ID
    if (role === 'Parent') {
      query = query.eq('parent_user_id', req.user?.id);
    }

    const { data, error } = await query;
    if (error) throw error;
    sendSuccess(res, data, 'Queries retrieved successfully');
  } catch (err: unknown) {
    handleRouteError(res, err, 'GET_QUERIES');
  }
});

// CREATE a query (Parent only)
router.post('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const validated = CreateQuerySchema.safeParse(req.body);
    if (!validated.success) {
      return sendError(res, fromZodError(validated.error).toString(), 400);
    }
    const { student_id, subject, message } = validated.data;
    const { academyId, user } = req;

    const { data, error } = await req.supabase!
      .from('parent_queries')
      .insert([{
        academy_id: academyId,
        student_id,
        parent_user_id: user?.id,
        subject,
        message,
        status: 'OPEN'
      }])
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Query submitted successfully', 201);
  } catch (err: unknown) {
    handleRouteError(res, err, 'POST_QUERY');
  }
});

// UPDATE query status (Admin only)
router.put('/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const validated = UpdateStatusSchema.safeParse(req.body);
    if (!validated.success) {
      return sendError(res, fromZodError(validated.error).toString(), 400);
    }
    const { status } = validated.data;
    const { academyId } = req;

    const { data, error } = await req.supabase!
      .from('parent_queries')
      .update({ status })
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Query status updated');
  } catch (err: unknown) {
    handleRouteError(res, err, 'UPDATE_QUERY_STATUS');
  }
});

export default router;

