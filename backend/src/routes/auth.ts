import express, { Response, Request } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { supabase as supabaseAdmin } from '../config/supabase';
import { sendSuccess, sendError } from '../utils/response';

import { z } from 'zod';
import { fromZodError } from 'zod-validation-error';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is not set. Server cannot start.');
  process.exit(1);
}

// Validation Schemas
const LoginSchema = z.object({
    identifier: z.string().min(1, "Username or email is required"),
    password: z.string().min(1, "Password is required")
});

const StaffLoginSchema = z.object({
    username: z.string().min(1, "Username is required"),
    password: z.string().min(1, "Password is required"),
    academyId: z.string().uuid("Invalid Academy ID")
});

// Unified Login (Staff fall-back)
router.post('/unified-login', async (req: Request, res: Response) => {
    try {
        const validated = LoginSchema.safeParse(req.body);
        if (!validated.success) {
            return sendError(res, fromZodError(validated.error).toString(), 400);
        }
        const { identifier, password } = validated.data;

        // Fetch staff member by username OR email across all academies
        const { data: staffList, error } = await supabaseAdmin
            .from('staff')
            .select('id, username, full_name, email, phone, role, academy_id, is_active, password_hash')
            .or(`username.eq.${identifier},email.eq.${identifier}`)
            .eq('is_active', true);

        if (error || !staffList || staffList.length === 0) {
            return sendError(res, 'Invalid credentials', 401);
        }

        // If multiple matches (unlikely if emails are unique), try to verify password for all
        // For now, take the first one or better, try to find the right one
        let staff = null;
        for (const s of staffList) {
            const isValid = await bcrypt.compare(password, s.password_hash);
            if (isValid) {
                staff = s;
                break;
            }
        }

        if (!staff) {
            // FALLBACK: Try to see if this is an Owner logging in with username
            // Find academy where owner has this slug/username
            const { data: academy } = await supabaseAdmin
                .from('academies')
                .select('id, owner_user_id')
                .eq('slug', identifier.toLowerCase())
                .maybeSingle();
            
            if (academy) {
                return sendError(res, 'Owners must use their registered email address to log in.', 401);
            }
            
            return sendError(res, 'Invalid credentials', 401);
        }

        // Generate token
        const token = jwt.sign(
            { 
                id: staff.id, 
                username: staff.username, 
                role: staff.role, 
                academyId: staff.academy_id,
                permissions: (staff as any).permissions || [],
                type: 'staff' 
            },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        // Log login activity
        await supabaseAdmin.from('staff_login_history').insert({
            staff_id: staff.id,
            academy_id: staff.academy_id,
            ip_address: req.ip,
            user_agent: req.headers['user-agent']
        });

        sendSuccess(res, { 
            token, 
            user: { 
                id: staff.id, 
                username: staff.username, 
                full_name: staff.full_name,
                role: staff.role 
            } 
        }, 'Login successful');

    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Internal error';
        console.error('[Unified Login Error]', message);
        sendError(res, 'Internal server error during login');
    }
});

// Staff Login (Legacy/Internal)
router.post('/staff-login', async (req: Request, res: Response) => {
    try {
        const validated = StaffLoginSchema.safeParse(req.body);
        if (!validated.success) {
            return sendError(res, fromZodError(validated.error).toString(), 400);
        }
        const { username, password, academyId } = validated.data;

        // Fetch staff member
        const { data: staff, error } = await supabaseAdmin
            .from('staff')
            .select('id, username, full_name, email, phone, role, academy_id, is_active, password_hash')
            .eq('username', username)
            .eq('academy_id', academyId)
            .eq('is_active', true)
            .single();

        if (error || !staff) {
            return sendError(res, 'Invalid credentials or account deactivated', 401);
        }

        // Verify password
        const isValid = await bcrypt.compare(password, staff.password_hash);
        if (!isValid) {
            return sendError(res, 'Invalid credentials', 401);
        }

        // Generate token
        const token = jwt.sign(
            { 
                id: staff.id, 
                username: staff.username, 
                role: staff.role, 
                academyId: staff.academy_id,
                permissions: (staff as any).permissions || [],
                type: 'staff' 
            },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        // Log login activity
        await supabaseAdmin.from('staff_login_history').insert({
            staff_id: staff.id,
            academy_id: staff.academy_id,
            ip_address: req.ip,
            user_agent: req.headers['user-agent']
        });

        sendSuccess(res, { 
            token, 
            user: { 
                id: staff.id, 
                username: staff.username, 
                full_name: staff.full_name,
                role: staff.role 
            } 
        }, 'Login successful');

    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Internal error';
        console.error('[Staff Login Error]', message);
        sendError(res, 'Internal server error during login');
    }
});

export default router;

