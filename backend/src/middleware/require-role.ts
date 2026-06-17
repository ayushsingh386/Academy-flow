import { Response, NextFunction } from 'express';
import { AuthRequest, UserRole } from './auth';
import { ROLES, RoleName, mapRole } from '../config/roles';
import { auditLog } from '../utils/audit-logger';

/**
 * requireRole checks if the current user has the minimum required permission level
 * or matches one of the allowed roles.
 * 
 * @param minRole The lowest RoleName allowed to access the resource, or an array of allowed UserRole strings.
 */
export const requireRole = (minRole: RoleName | UserRole[] | string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Get user role from request (set by requireAuth)
      const userRoleStr = req.role || (req.user as any).user_metadata?.role || (req.user as any).role;

      if (Array.isArray(minRole)) {
        // Exact match check (Owner and super_admin bypass by default)
        if (userRoleStr === 'Owner' || userRoleStr === 'super_admin') {
          return next();
        }
        if (userRoleStr && minRole.includes(userRoleStr as any)) {
          return next();
        }

        // Log unauthorized access attempt
        auditLog({
          academyId: req.academyId || 'SYSTEM',
          actorId: (req.user as any).id,
          actorEmail: (req.user as any).email,
          action: 'UNAUTHORIZED',
          resourceType: 'PERMISSION',
          metadata: {
            reason: 'Role not allowed (exact match)',
            userRole: userRoleStr,
            allowedRoles: minRole,
            url: req.originalUrl,
            method: req.method
          }
        });

        return res.status(403).json({
          error: 'Forbidden',
          message: `This action requires one of the following roles: ${minRole.join(', ')}`
        });
      } else {
        const userRoleName = mapRole(userRoleStr);
        const userLevel = ROLES[userRoleName];
        const requiredLevel = ROLES[minRole as RoleName];

        // Check hierarchy (Lower number = Higher permission)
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
      }
    } catch (error: any) {
      console.error('[requireRole Error]', error.message);
      res.status(500).json({ error: 'Internal RBAC error' });
    }
  };
};

