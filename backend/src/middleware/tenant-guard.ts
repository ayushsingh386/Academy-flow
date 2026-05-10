import { Response, NextFunction } from 'express';
import { AuthRequest, getSubdomain } from './auth';
import { supabase } from '../config/supabase';
import { auditLog } from '../utils/audit-logger';

const academyCache = new Map<string, { id: string; expiry: number }>();
const CACHE_TTL = 300000; // 5 minutes

/**
 * tenantGuard is responsible for resolving the current academy context based on the subdomain.
 * It sets req.academyId and req.subdomain if a valid slug is found in the database.
 * Uses a local cache to minimize database lookups.
 */
export const tenantGuard = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const hostname = req.hostname;
    const subdomain = getSubdomain(hostname);

    if (!subdomain) {
      return next();
    }

    // 1. Resolve Academy ID from subdomain (academy_slug)
    let subdomainAcademyId: string | null = null;
    const cached = academyCache.get(subdomain);
    
    if (cached && cached.expiry > Date.now()) {
      subdomainAcademyId = cached.id;
    } else {
      const { data } = await supabase
        .from('academies')
        .select('id')
        .eq('academy_slug', subdomain)
        .single();
      
      if (data) {
        subdomainAcademyId = data.id;
        academyCache.set(subdomain, { id: data.id, expiry: Date.now() + CACHE_TTL });
      }
    }

    if (subdomainAcademyId) {
      // Set the canonical academyId for all downstream operations
      req.academyId = subdomainAcademyId;
      req.subdomain = subdomain;
    }

    next();
  } catch (error: any) {
    console.error('[TenantGuard Exception]', error.message);
    next(); // Continue even if resolution fails, auth will handle missing academyId
  }
};
