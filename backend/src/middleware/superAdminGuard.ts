import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { createClient } from '@supabase/supabase-js';

const ALLOWED_IPS = (process.env.SUPER_ADMIN_ALLOWED_IPS || '').split(',').map(ip => ip.trim());

// Create a local supabase admin client for verification
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

export interface SuperAdminRequest extends Request {
  super_admin_id?: string;
}

export async function superAdminGuard(req: SuperAdminRequest, res: Response, next: NextFunction) {
  // IP whitelist check (skip in development if not configured)
  if (process.env.NODE_ENV === 'production' && ALLOWED_IPS.length > 0 && ALLOWED_IPS[0] !== '') {
    const requestIp = req.ip || req.socket.remoteAddress || '';
    if (!ALLOWED_IPS.includes(requestIp)) {
      console.warn('[SuperAdmin] Unauthorized IP attempt:', requestIp);
      return res.status(403).json({ error: 'Access denied' });
    }
  }

  const token = req.headers.authorization?.substring(7);
  if (!token) return res.status(401).json({ error: 'Super admin authentication required' });

  try {
    // 1. Try Custom Super Admin Token (for dedicated accounts/scripts)
    try {
      const secret = process.env.SUPER_ADMIN_JWT_SECRET || 'fallback_super_secret_for_dev_only';
      const payload = jwt.verify(token, secret) as any;
      if (payload.type === 'super_admin') {
        req.super_admin_id = payload.id;
        return next();
      }
    } catch (e) {
      // Fall through to Supabase check
    }

    // 2. Try Supabase Token (for Web UI login)
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
    
    if (error || !user) {
      throw new Error('Invalid token');
    }

    const role = user.user_metadata?.role || user.app_metadata?.role;
    if (role !== 'super_admin') {
      console.warn(`[SuperAdmin] Access denied for user ${user.email} with role ${role}`);
      return res.status(403).json({ error: 'Super admin privileges required' });
    }

    req.super_admin_id = user.id;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid super admin token' });
  }
}
