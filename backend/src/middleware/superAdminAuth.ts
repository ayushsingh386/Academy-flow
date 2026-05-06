import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';

/**
 * Middleware to strictly enforce super_admin role.
 * Must be used AFTER requireAuth middleware.
 */
export const requireSuperAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.role !== 'super_admin') {
    console.warn(`[Security Alert] Non-superadmin user ${req.user?.id} attempted to access superadmin endpoint ${req.path}`);
    return res.status(403).json({ 
      error: 'Access Denied: This area is restricted to platform super-administrators only.',
      code: 'SUPER_ADMIN_REQUIRED'
    });
  }
  next();
};
