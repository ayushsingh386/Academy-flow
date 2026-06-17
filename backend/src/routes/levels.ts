import express, { Response } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import { sendSuccess, sendError } from '../utils/response';

const router = express.Router();

/**
 * @desc    Create a new level
 * @access  Private (Admin only)
 */
router.post('/', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { name, branch_id, description } = req.body;
    const { academyId } = req;

    if (!name) {
      return sendError(res, 'Level name is required', 400);
    }

    const { data, error } = await req.supabase!
      .from('levels')
      .insert([{ 
        academy_id: academyId, 
        name, 
        branch_id: branch_id || null, 
        description: description || null 
      }])
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Level created successfully', 201);
  } catch (err: any) {
    console.error('[Level POST]', err);
    sendError(res, err.message, 500);
  }
});

/**
 * @desc    Get all levels for the academy
 * @access  Private
 */
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const includeInactive = req.query.include_inactive === 'true' || req.query.all === 'true';

    let query = req.supabase!
      .from('levels')
      .select('*, branches(name)')
      .eq('academy_id', academyId);

    if (!includeInactive) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query.order('name');

    if (error) throw error;
    sendSuccess(res, data, 'Levels retrieved successfully');
  } catch (err: any) {
    console.error('[Level GET]', err);
    sendError(res, err.message, 500);
  }
});

/**
 * @desc    Update a level
 * @access  Private (Admin only)
 */
router.patch('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { name, branch_id, description, is_active } = req.body;

    const updates: any = { updated_at: new Date().toISOString() };
    if (name !== undefined) updates.name = name;
    if (branch_id !== undefined) updates.branch_id = branch_id;
    if (description !== undefined) updates.description = description;
    if (is_active !== undefined) updates.is_active = is_active;

    const { data, error } = await req.supabase!
      .from('levels')
      .update(updates)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Level not found', 404);

    sendSuccess(res, data, 'Level updated successfully');
  } catch (err: any) {
    console.error('[Level PATCH]', err);
    sendError(res, err.message, 500);
  }
});

/**
 * @desc    Delete a level
 * @access  Private (Admin only)
 */
router.delete('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;

    const { error } = await req.supabase!
      .from('levels')
      .delete()
      .match({ id, academy_id: academyId });

    if (error) throw error;

    sendSuccess(res, null, 'Level deleted successfully');
  } catch (err: any) {
    console.error('[Level DELETE]', err);
    sendError(res, err.message, 500);
  }
});

export default router;
