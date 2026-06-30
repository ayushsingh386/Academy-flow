import express, { Response } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';
import { sendSuccess, sendError } from '../utils/response';

const router = express.Router();

/**
 * @desc    Create a new branch
 * @access  Private (Admin only)
 */
router.post('/', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { name, address, contact_number, mode } = req.body;
    const { academyId } = req;

    if (!name) {
      return sendError(res, 'Branch name is required', 400);
    }

    const { data, error } = await req.supabase!
      .from('branches')
      .insert([{ academy_id: academyId, name, address, contact_number, mode: mode || 'offline' }])
      .select()
      .single();

    if (error) throw error;
    sendSuccess(res, data, 'Branch created successfully', 201);
  } catch (err: any) {
    console.error('[Branch POST]', err);
    sendError(res, err.message, 500);
  }
});

/**
 * @desc    Get all branches for the academy
 * @access  Private
 */
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { academyId } = req;
    const includeInactive = req.query.include_inactive === 'true' || req.query.all === 'true';

    let query = req.supabase!
      .from('branches')
      .select('*')
      .eq('academy_id', academyId);

    if (!includeInactive) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query.order('name');

    if (error) throw error;

    if (req.role === 'Manager' && req.user) {
      const filtered = (data || []).filter((b: any) => {
        if (!b.address) return false;
        try {
          const addr = typeof b.address === 'string' ? JSON.parse(b.address) : b.address;
          return addr.manager_id === req.user.id;
        } catch {
          return false;
        }
      });
      return sendSuccess(res, filtered, 'Branches retrieved successfully');
    }

    sendSuccess(res, data, 'Branches retrieved successfully');
  } catch (err: any) {
    console.error('[Branch GET]', err);
    sendError(res, err.message, 500);
  }
});

/**
 * @desc    Update a branch
 * @access  Private (Admin only)
 */
router.patch('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;
    const { name, address, contact_number, is_active, mode } = req.body;

    const updates: any = { updated_at: new Date().toISOString() };
    if (name !== undefined) updates.name = name;
    if (address !== undefined) updates.address = address;
    if (contact_number !== undefined) updates.contact_number = contact_number;
    if (is_active !== undefined) updates.is_active = is_active;
    if (mode !== undefined) updates.mode = mode;

    const { data, error } = await req.supabase!
      .from('branches')
      .update(updates)
      .match({ id, academy_id: academyId })
      .select()
      .single();

    if (error) throw error;
    if (!data) return sendError(res, 'Branch not found', 404);

    sendSuccess(res, data, 'Branch updated successfully');
  } catch (err: any) {
    console.error('[Branch PATCH]', err);
    sendError(res, err.message, 500);
  }
});

/**
 * @desc    Delete a branch
 * @access  Private (Owner only)
 */
router.delete('/:id', requireAuth, requireRole('OWNER'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { academyId } = req;

    const { error } = await req.supabase!
      .from('branches')
      .delete()
      .match({ id, academy_id: academyId });

    if (error) throw error;

    sendSuccess(res, null, 'Branch deleted successfully');
  } catch (err: any) {
    console.error('[Branch DELETE]', err);
    sendError(res, err.message, 500);
  }
});

export default router;
