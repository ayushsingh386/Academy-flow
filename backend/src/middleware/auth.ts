import { Request, Response, NextFunction } from 'express';
import { createClient, User } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import { getSupabase } from '../config/supabase';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is not set.');
  process.exit(1);
}

// Simple token-to-user cache to prevent Supabase rate limiting
const userCache = new Map<string, { user: User; expiry: number }>();
const CACHE_TTL = 30000; // 30 seconds

export type UserRole = 'Owner' | 'Admin' | 'Sales Person' | 'Coach' | 'Parent' | 'super_admin';

export interface AcademyInfo {
  id: string;
  academy_name?: string;
  status?: string;
  subscription_status?: string;
  trial_expires_at?: string;
  slug?: string;
}

export interface AuthRequest extends Request {
  user?: User | { id: string; username: string };
  role?: UserRole;
  academyId?: string;
  supabase?: ReturnType<typeof getSupabase>;
  isStaff?: boolean;
  academy?: AcademyInfo; 
  subdomain?: string;
}

/**
 * Extracts subdomain from host.
 */
export const getSubdomain = (hostname: string): string | null => {
  const parts = hostname.split('.');
  if (hostname.includes('localhost') || hostname.includes('lvh.me')) {
    if (parts.length >= 2) return parts[0];
    return null;
  }
  if (parts.length >= 3) {
    const sub = parts[0];
    if (sub === 'www') return null;
    return sub;
  }
  return null;
};

export const tenantMiddleware = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const subdomain = getSubdomain(req.hostname);
    req.subdomain = subdomain || undefined;

    if (subdomain) {
      const { data: academy } = await supabase
        .from('academies')
        .select('id, academy_name, slug, status, subscription_status, trial_expires_at')
        .eq('slug', subdomain)
        .maybeSingle();

      if (academy) {
        req.academyId = academy.id;
        req.academy = academy;
      }
    }
    next();
  } catch (error) {
    console.error('[Tenant Middleware Error]', error);
    next();
  }
};

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: No token provided' });
  }

  const token = authHeader.split(' ')[1];

  try {
    // 1. Try Staff JWT first (Internal system)
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as any;
      if (decoded && decoded.type === 'staff') {
        req.user = { id: decoded.id, username: decoded.username };
        req.role = decoded.role;
        req.academyId = decoded.academyId;
        req.isStaff = true;
        req.supabase = getSupabase(); 
        return next();
      }
    } catch (err) {
      // Not a valid staff token, proceed to Supabase check
    }

    // 2. Check Cache for Supabase tokens
    let user: User | null = null;
    const cached = userCache.get(token);
    if (cached && cached.expiry > Date.now()) {
      user = cached.user;
    } else {
      // 3. Fetch from Supabase
      const { data: { user: sbUser }, error } = await supabase.auth.getUser(token);
      if (error || !sbUser) {
        return res.status(401).json({ error: 'Unauthorized: Invalid token' });
      }
      user = sbUser;
      // 4. Store in Cache
      userCache.set(token, { user, expiry: Date.now() + CACHE_TTL });
    }

    req.user = user;
    req.role = (user.user_metadata?.role as UserRole) || 'Owner'; 
    req.isStaff = false;
    req.supabase = getSupabase(token);
    
    // 5. Securely set academyId from user metadata/app_metadata
    let sessionId = user.app_metadata?.academy_id || user.user_metadata?.academy_id;
    const headerId = req.headers['x-academy-id'] as string;
    
    // Fallback: If sessionId is missing, find the academy where this user is the owner
    if (!sessionId && req.role === 'Owner') {
      const { data: ownedAcademy } = await supabase
        .from('academies')
        .select('id')
        .eq('owner_user_id', user.id)
        .maybeSingle();
      
      if (ownedAcademy) {
        sessionId = ownedAcademy.id;
      }
    }

    const rawId = sessionId || headerId;

    if (rawId && rawId !== 'undefined' && rawId !== 'null') {
      // If tenantMiddleware already set academyId from subdomain, verify it matches
      if (req.academyId && req.academyId !== rawId && req.role !== 'super_admin') {
         console.warn(`[Security Alert] User ${user.id} (Tenant: ${rawId}) attempted to access subdomain tenant ${req.academyId}`);
         return res.status(403).json({ 
           error: 'Access Denied: Your account does not belong to this academy URL.',
           code: 'TENANT_MISMATCH'
         });
      }
      
      req.academyId = rawId;
      
      // 6. SaaS Validation for Owners
      if (req.role === 'Owner') {
        if (!req.academy || req.academy.id !== req.academyId) {
          const { data: academy } = await supabase
            .from('academies')
            .select('id, status, subscription_status, trial_expires_at')
            .eq('id', rawId)
            .maybeSingle();
          if (academy) req.academy = academy;
        }

        const academyStatus = req.academy?.status;
        const skipSaaSCheck = req.path.startsWith('/saas') || req.path === '/settings' || req.path === '/subscription';
        
        if (!skipSaaSCheck) {
          if (academyStatus && academyStatus !== 'approved') {
            return res.status(403).json({ error: 'Academy access pending approval.', status: academyStatus });
          }

          if (req.academy?.subscription_status === 'expired') {
            return res.status(403).json({ error: 'Subscription expired. Please renew to continue.', subscriptionStatus: 'expired' });
          }

          if (req.academy?.subscription_status === 'trial' && req.academy?.trial_expires_at) {
            const trialExpired = new Date(req.academy.trial_expires_at) < new Date();
            if (trialExpired) {
              return res.status(403).json({ error: 'Trial period ended. Please upgrade to a paid plan.', subscriptionStatus: 'expired' });
            }
          }
        }
      }
    } else if (req.role !== 'super_admin') {
      console.warn(`[Auth] Missing academy ID for user ${user.id} on ${req.path}`);
      return res.status(403).json({ error: 'Tenant context required. Please re-login or contact support.' });
    }
    
    next();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[Auth Middleware Error]', message);
    res.status(500).json({ error: 'Internal server error during authentication' });
  }
};

export const requireRole = (allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (req.role === 'Owner') return next();
    if (!req.role || !allowedRoles.includes(req.role)) {
      return res.status(403).json({ error: `Forbidden: This action requires one of the following roles: ${allowedRoles.join(', ')}` });
    }
    next();
  };
};


