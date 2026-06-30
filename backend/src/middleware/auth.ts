import { Request, Response, NextFunction } from 'express';
import { createClient, User } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import { getSupabase } from '../config/supabase';
import { auditLog } from '../utils/audit-logger';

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

export type UserRole = 'Owner' | 'Admin' | 'Sales Person' | 'Coach' | 'Manager' | 'Student' | 'Parent' | 'super_admin';

const ROLE_DEFAULTS: Record<string, string[]> = {
  'Owner': ['*'],
  'Admin': [
    'Dashboard', 'Dashboard: AI', 'Dashboard: Stats', 'Dashboard: Revenue', 'Dashboard: Analytics', 'Dashboard: Tasks', 'Dashboard: Operations',
    'Leads', 'Demo Management', 'Automation', 'Messages', 'Students', 'Batches', 'Attendance', 'Homework', 'Coaches', 'Coach Intelligence', 'Staff Members', 'Fees & Payments', 'Academy Plan', 'Syllabus', 'Reports', 'Emergency Logs', 'Extra Sessions', 'Enrollments', 'Managers'
  ],
  'Manager': [
    'Dashboard', 'Dashboard: Stats', 'Dashboard: Operations', 'Dashboard: Analytics', 'Dashboard: Tasks',
    'Branches', 'Levels', 'Batches', 'Coaches', 'Students', 'Fees & Payments', 'Enrollments', 'Sessions', 'Calendar', 'Reports'
  ],
  'Sales Person': ['Leads', 'Demo Management', 'Messages', 'Automation', 'Dashboard', 'Enrollments', 'Managers'],
  'Coach': [
    'Students', 'Batches', 'Attendance', 'Homework', 'Syllabus', 
    'Extra Sessions', 'Coach Intelligence', 'Availability', 'Enrollments'
  ],
  'Student': ['Dashboard', 'Sessions', 'Calendar', 'Enrollments', 'Reports', 'Payments', 'Wallet', 'Homework', 'Attendance', 'Syllabus'],
  'Parent': ['Homework', 'Attendance', 'Syllabus']
};

export interface AcademyInfo {
  id: string;
  academy_name?: string;
  status?: string;
  subscription_status?: string;
  trial_expires_at?: string;
  slug?: string;
}

export interface AuthRequest extends Request {
  user?: any;
  role?: UserRole;
  academyId?: string;
  supabase?: ReturnType<typeof getSupabase>;
  isStaff?: boolean;
  academy?: AcademyInfo; 
  subdomain?: string;
  permissions?: string[];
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
  const academyHeader = req.headers['x-academy-id'] as string;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    console.warn('[Auth] No token provided in Authorization header');
    return res.status(401).json({ error: 'Unauthorized: No token provided' });
  }

  const token = authHeader.split(' ')[1];

  try {
    // 1. Try Staff JWT first (Internal system)
    try {
      const decoded = jwt.verify(token, JWT_SECRET!) as {
        id: string;
        username: string;
        role: UserRole;
        academyId: string;
        type: string;
        permissions?: string[];
      };
      
      if (decoded && decoded.type === 'staff') {
        // console.log('[Auth] Valid Staff JWT verified for:', decoded.username);
        req.user = { id: decoded.id, username: decoded.username };
        req.role = decoded.role;
        req.academyId = decoded.academyId;
        req.permissions = decoded.permissions && decoded.permissions.length > 0 
          ? decoded.permissions 
          : (ROLE_DEFAULTS[decoded.role] || ['Dashboard']);
        req.isStaff = true;
        req.supabase = getSupabase(); 
        return next();
      }
    } catch (jwtError) {
        // Log details if it's likely a staff token (has our custom claims)
        const decodedAnyway = jwt.decode(token) as any;
        if (decodedAnyway && decodedAnyway.type === 'staff') {
          console.error('[Auth] Staff JWT verification failed:', (jwtError as Error).message);
          console.error('[Auth] Token prefix:', token.substring(0, 15), '... Secret length:', JWT_SECRET?.length);
        }
      }

      // 2. Fetch from Supabase
      try {
        // Use the user's token with Supabase to get user details
        const { data: { user: sbUser }, error } = await supabase.auth.getUser(token);
        if (error || !sbUser) {
          // Check if this was supposed to be a staff token
          const decodedAnyway = jwt.decode(token) as any;
          const isStaffIntent = decodedAnyway && decodedAnyway.type === 'staff';
          
          console.error('[Auth] Auth failed.', {
            isStaffToken: isStaffIntent,
            sbError: error?.message || 'No user returned',
            academyHeader
          });

          return res.status(401).json({ 
            error: 'Unauthorized: Invalid token', 
            details: isStaffIntent 
              ? 'Staff session expired or invalid secret. Please log in again.' 
              : (error?.message || 'Supabase could not verify this token')
          });
        }

      const role = (sbUser.user_metadata?.role || 'Owner') as UserRole;
      const permissions = sbUser.user_metadata?.permissions || ROLE_DEFAULTS[sbUser.user_metadata?.role || 'Owner'] || ['Dashboard'];

      req.user = {
        id: sbUser.id,
        username: sbUser.email || '',
        email: sbUser.email || '',
        role,
        academyId: sbUser.user_metadata?.academy_id || sbUser.app_metadata?.academy_id || null,
        permissions
      } as any;
      
      req.role = role;
      req.permissions = permissions;
    } catch (sbError: any) {
      console.error('[Auth] Critical error during Supabase verification:', sbError.message);
      return res.status(401).json({ error: 'Unauthorized: Invalid token' });
    }

    req.isStaff = false;
    req.supabase = getSupabase(token);
    
    // 3. Extract tenant claim from JWT
    const sessionId = (req.user as any)?.academyId;

    // 4. Dual Validation Security Check
    // Compare subdomain-derived academyId (if present) with JWT claim
    if (req.academyId && sessionId && req.academyId !== sessionId) {
      auditLog({
        academyId: req.academyId,
        actorId: req.user?.id || 'unknown',
        actorEmail: (req.user as any)?.email || 'unknown',
        action: 'SECURITY_VIOLATION',
        resourceType: 'TENANT',
        metadata: {
          reason: 'Cross-tenant access attempt (Dual Validation)',
          subdomainAcademyId: req.academyId,
          jwtAcademyId: sessionId,
          url: req.originalUrl,
          ip: req.ip
        }
      });

      console.warn(`[Security Violation] User ${(req.user as any)?.email} blocked from accessing ${req.academyId} using token for ${sessionId}`);

      return res.status(403).json({ 
        error: 'Access Denied', 
        message: 'Your session does not match this academy URL. Please log in at this URL.' 
      });
    }

    // Use JWT claim as fallback if subdomain didn't provide context
    if (!req.academyId && sessionId) {
      req.academyId = sessionId;
    }
    
    // 5. Fallback for Owners without academy_id in claim
    if (!req.academyId && req.role === 'Owner') {
      const { data: ownedAcademy } = await supabase
        .from('academies')
        .select('id')
        .eq('owner_user_id', req.user?.id)
        .maybeSingle();
      
      if (ownedAcademy) {
        req.academyId = ownedAcademy.id;
      }
    }

    // 6. Access Control for Provisioning vs Production
    const originalUrl = req.originalUrl || '';
    const isProvisioning = originalUrl.toLowerCase().includes('provision') || 
                          originalUrl.toLowerCase().includes('onboarding') ||
                          originalUrl.toLowerCase().includes('setup') ||
                          (req.role === 'Owner' && (originalUrl.includes('/api/academies/settings') || originalUrl.includes('/api/auth/me')));

    if (!req.academyId && !isProvisioning && req.role !== 'super_admin') {
      console.error(`[Auth] No academy context for user ${(req.user as any)?.email} on ${req.path}`);
      return res.status(403).json({ error: 'Academy context required. Please contact support.' });
    }

    return next();
  } catch (error: any) {
    console.error('[Auth Middleware Exception]', error.message);
    res.status(500).json({ error: 'Internal security layer error' });
  }
};

import { requireRole as requireRoleImpl } from './require-role';
export const requireRole = requireRoleImpl;



