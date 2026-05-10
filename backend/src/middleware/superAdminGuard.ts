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
  // Retrieve allowed IPs from environment, filtering out empty strings
  const ALLOWED_IPS = (process.env.SUPER_ADMIN_ALLOWED_IPS || '')
    .split(',')
    .map(ip => ip.trim())
    .filter(ip => ip !== '');

  const requestIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0].trim() || req.ip || req.socket.remoteAddress || '';

  // Log for debugging (only once)
  if (req.method === 'GET' && req.originalUrl.includes('dashboard')) {
    console.log(`[SuperAdmin Auth] Request from IP: ${requestIp} (Proxied: ${req.headers['x-forwarded-for']})`);
  }

  try {
    // 1. IP Whitelist Check (Only if configured)
    if (ALLOWED_IPS.length > 0) {
      const isAllowed = ALLOWED_IPS.includes(requestIp) || 
                       requestIp === '127.0.0.1' || 
                       requestIp === '::1' || 
                       requestIp === '::ffff:127.0.0.1';

      if (!isAllowed) {
        console.warn(`[SuperAdmin Security] Blocked unauthorized IP: ${requestIp}. To allow this IP, add it to SUPER_ADMIN_ALLOWED_IPS.`);
        return res.status(403).json({ 
          error: 'Access denied', 
          message: `Your IP address (${requestIp}) is not authorized to access administrative resources. Please whitelist it in the environment configuration.` 
        });
      }
    }
  } catch (error) {
    return res.status(500).json({ error: 'Internal security check error' });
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
      console.warn(`[SuperAdmin] Invalid token: ${error?.message || 'No user found'}`);
      return res.status(401).json({ error: 'Invalid token' });
    }

    const role = user.user_metadata?.role || user.app_metadata?.role;
    console.log(`[SuperAdmin] Authorizing request for ${user.email}. Role: ${role}`);
    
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
