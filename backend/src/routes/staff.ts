import express, { Response } from 'express';
import bcrypt from 'bcryptjs';
import { sendSuccess, sendError } from '../utils/response';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { requireRole } from '../middleware/require-role';

const router = express.Router();

// Get all staff members (Admin and Owner can view)
router.get('/', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
    try {
        const { academyId } = req;
        const { data, error } = await req.supabase!
            .from('staff')
            .select('id, username, full_name, email, phone, role, academy_id, is_active, created_at')
            .eq('academy_id', academyId)
            .eq('is_archived', false)
            .order('created_at', { ascending: false });

        if (error) throw error;
        sendSuccess(res, data);
    } catch (err: any) {
        console.error('[Staff GET]', err);
        sendError(res, err.message);
    }
});

// Get all archived staff members
router.get('/archived', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
    try {
        const { academyId } = req;
        const { data, error } = await req.supabase!
            .from('staff')
            .select('id, username, full_name, email, phone, role, academy_id, is_active, created_at')
            .eq('academy_id', academyId)
            .eq('is_archived', true)
            .order('created_at', { ascending: false });

        if (error) throw error;
        sendSuccess(res, data);
    } catch (err: any) {
        console.error('[Staff Archived GET]', err);
        sendError(res, err.message);
    }
});

// Add new staff member (Owner only)
router.post('/', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
    const { username, password, full_name, role, email, phone, experience_years, specialization, permissions } = req.body;
    const { academyId } = req;

    if (!username || !password || !role) {
        return sendError(res, 'Username, password and role are required', 400);
    }

    try {
        // Check if username already exists for this academy
        const { data: existing } = await req.supabase!
            .from('staff')
            .select('id')
            .eq('academy_id', academyId)
            .eq('username', username)
            .maybeSingle();

        if (existing) {
            return sendError(res, 'Username already taken in this academy', 400);
        }

        const password_hash = await bcrypt.hash(password, 10);

        const { data, error } = await req.supabase!
            .from('staff')
            .insert({
                academy_id: academyId,
                username,
                password_hash,
                full_name,
                role,
                email,
                phone,
                experience_years: experience_years ? parseInt(experience_years) : 0,
                specialization,
                is_active: true,
                // permissions: permissions || [] // Temporarily disabled until column is added to DB
            })
            .select('id, username, full_name, email, phone, role, academy_id, is_active, created_at')
            .single();

        if (error) throw error;

        // Sync with coaches table if role is Coach
        if (role === 'Coach') {
            const coachEmail = email || `${username}@coach.chesscrm.com`;
            const { error: coachInsertError } = await req.supabase!
                .from('coaches')
                .upsert({
                    academy_id: academyId,
                    name: full_name || username,
                    email: coachEmail,
                    phone: phone || null,
                    username: username,
                    experience_years: experience_years ? parseInt(experience_years) : 0,
                    specialization: specialization || null,
                    availability_status: 'Available',
                    time_slot: null,
                    completed_sessions: 0
                }, { onConflict: 'username' });
            if (coachInsertError) {
                console.error('[Staff POST] Failed to sync coach to coaches table:', coachInsertError.message);
                // Still return success for staff creation, but log the sync error
            }
        }

        sendSuccess(res, data, 'Staff member added successfully');
    } catch (err: any) {
        console.error('[Staff POST]', err);
        sendError(res, err.message);
    }
});

// Update staff member (Owner only)
router.patch('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { academyId } = req;
    const { full_name, role, is_active, email, phone, password, experience_years, specialization, permissions } = req.body;

    try {
        const updateData: any = { full_name, role, is_active, email, phone };
        if (experience_years !== undefined) updateData.experience_years = parseInt(experience_years) || 0;
        if (specialization !== undefined) updateData.specialization = specialization;
        // if (permissions !== undefined) updateData.permissions = permissions; // Temporarily disabled until column is added to DB
        
        if (password) {
            updateData.password_hash = await bcrypt.hash(password, 10);
        }

        const { data, error } = await req.supabase!
            .from('staff')
            .update(updateData)
            .match({ id, academy_id: academyId })
            .select('id, username, full_name, email, phone, role, academy_id, is_active, created_at')
            .single();

        if (error) throw error;
        if (!data) return sendError(res, 'Staff member not found or access denied', 404);

        // Sync coach record if this staff member is a Coach
        if (data.role === 'Coach') {
            const coachUpdates: Record<string, unknown> = {};
            if (full_name !== undefined) coachUpdates.name = full_name;
            if (email !== undefined) coachUpdates.email = email;
            if (phone !== undefined) coachUpdates.phone = phone;
            if (experience_years !== undefined) coachUpdates.experience_years = parseInt(experience_years) || 0;
            if (specialization !== undefined) coachUpdates.specialization = specialization;

            if (Object.keys(coachUpdates).length > 0) {
                const { error: coachErr } = await req.supabase!
                    .from('coaches')
                    .update(coachUpdates)
                    .match({ username: data.username, academy_id: academyId });
                if (coachErr) {
                    console.error('[Staff PATCH] Coach sync failed:', coachErr.message);
                }
            }
        }

        sendSuccess(res, data, 'Staff member updated');
    } catch (err: any) {
        console.error('[Staff PATCH]', err);
        sendError(res, err.message);
    }
});

// Get staff login history (Owner only)
router.get('/history', requireAuth, requireRole('OWNER'), async (req: AuthRequest, res: Response) => {
    try {
        const { academyId } = req;
        const { data, error } = await req.supabase!
            .from('staff_login_history')
            .select('*, staff(username, full_name)')
            .eq('academy_id', academyId)
            .order('login_at', { ascending: false })
            .limit(100);

        if (error) throw error;
        sendSuccess(res, data);
    } catch (err: any) {
        console.error('[Staff History GET]', err);
        sendError(res, err.message);
    }
});

// Archive staff member
router.patch('/:id/archive', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { academyId } = req;

    try {
        // 1. Mark as archived in staff
        const { data, error } = await req.supabase!
            .from('staff')
            .update({ is_archived: true, is_active: false, archived_at: new Date().toISOString() })
            .match({ id, academy_id: academyId })
            .select('username, role')
            .single();

        if (error) throw error;
        if (!data) return sendError(res, 'Staff member not found', 404);

        // 2. Archive coach record if applicable
        if (data.role === 'Coach') {
            await req.supabase!
                .from('coaches')
                .update({ is_archived: true, archived_at: new Date().toISOString() })
                .match({ username: data.username, academy_id: academyId });
        }

        sendSuccess(res, data, 'Staff member archived');
    } catch (err: any) {
        console.error('[Staff Archive]', err);
        sendError(res, err.message);
    }
});

// Restore staff member
router.patch('/:id/restore', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { academyId } = req;

    try {
        const { data, error } = await req.supabase!
            .from('staff')
            .update({ is_archived: false, archived_at: null })
            .match({ id, academy_id: academyId })
            .select('username, role')
            .single();

        if (error) throw error;
        if (!data) return sendError(res, 'Staff member not found', 404);

        if (data.role === 'Coach') {
            await req.supabase!
                .from('coaches')
                .update({ is_archived: false, archived_at: null })
                .match({ username: data.username, academy_id: academyId });
        }

        sendSuccess(res, data, 'Staff member restored');
    } catch (err: any) {
        console.error('[Staff Restore]', err);
        sendError(res, err.message);
    }
});

// Delete staff member (Owner only)
router.delete('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { academyId } = req;

    try {
        // 1. Get staff details first to check for linked coach
        const { data: staff, error: fetchError } = await req.supabase!
            .from('staff')
            .select('id, username, full_name, email, phone, role, academy_id, is_active, created_at')
            .match({ id, academy_id: academyId })
            .single();

        if (fetchError || !staff) {
            return sendError(res, 'Staff member not found', 404);
        }

        // 2. If it's a coach, delete from coaches table too
        if (staff.role === 'Coach') {
            await req.supabase!
                .from('coaches')
                .delete()
                .match({ username: staff.username, academy_id: academyId });
        }

        // 3. Delete from staff table
        const { error: deleteError } = await req.supabase!
            .from('staff')
            .delete()
            .match({ id, academy_id: academyId });

        if (deleteError) throw deleteError;

        sendSuccess(res, null, 'Staff member deleted successfully');
    } catch (err: any) {
        console.error('[Staff DELETE]', err);
        sendError(res, err.message);
    }
});

// Get current profile (All staff)
router.get('/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
        const { academyId, user } = req;
        const { data, error } = await req.supabase!
            .from('staff')
            .select('id, username, full_name, email, phone, role, academy_id, is_active, created_at')
            .match({ id: user!.id, academy_id: academyId })
            .single();

        if (error) throw error;
        sendSuccess(res, data);
    } catch (err: any) {
        console.error('[Profile GET]', err);
        sendError(res, err.message);
    }
});

// Update self profile (All staff)
router.patch('/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    const { full_name, email, phone, password } = req.body;
    const { academyId, user } = req;

    try {
        const updateData: any = {};
        if (full_name !== undefined) updateData.full_name = full_name;
        if (email !== undefined) updateData.email = email;
        if (phone !== undefined) updateData.phone = phone;
        
        if (password) {
            updateData.password_hash = await bcrypt.hash(password, 10);
        }

        const { data, error } = await req.supabase!
            .from('staff')
            .update(updateData)
            .match({ id: user!.id, academy_id: academyId })
            .select('id, username, full_name, email, phone, role, academy_id, is_active, created_at')
            .single();

        if (error) throw error;
        sendSuccess(res, data, 'Profile updated successfully');
    } catch (err: any) {
        console.error('[Profile PATCH]', err);
        sendError(res, err.message);
    }
});

export default router;

