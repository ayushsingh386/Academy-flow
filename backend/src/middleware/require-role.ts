import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';
import { ROLES, RoleName, mapRole } from '../config/roles';
import { auditLog } from '../utils/audit-logger';

/**
 * requireRole checks if the current user has the minimum required permission level.
 * 
 * @param minRole The lowest RoleName allowed to access the resource.
 */
export const requireRole = (minRole: RoleName) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // 1. Get user role from request (set by requireAuth)
      // If req.role is missing, we map from req.user metadata
      const userRoleStr = req.role || (req.user as any).user_metadata?.role;
      const userRoleName = mapRole(userRoleStr);
      
      const userLevel = ROLES[userRoleName];
      const requiredLevel = ROLES[minRole];

      // 2. Check hierarchy (Lower number = Higher permission)
      if (userLevel > requiredLevel) {
        
        // Log unauthorized access attempt
        auditLog({
          academyId: req.academyId || 'SYSTEM',
          actorId: (req.user as any).id,
          actorEmail: (req.user as any).email,
          action: 'UNAUTHORIZED',
          resourceType: 'PERMISSION',
          metadata: {
            reason: 'Insufficient role level',
            userRole: userRoleName,
            requiredRole: minRole,
            url: req.originalUrl,
            method: req.method
          }
        });

        return res.status(403).json({ 
          error: 'Forbidden',
          message: `This action requires ${minRole} permissions or higher.` 
        });
      }

      next();
    } catch (error: any) {
      console.error('[requireRole Error]', error.message);
      res.status(500).json({ error: 'Internal RBAC error' });
    }
  };
};
