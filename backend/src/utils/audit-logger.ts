import { supabase } from '../config/supabase';

export interface AuditLogOptions {
  academyId: string;
  actorId?: string;
  actorEmail?: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'EXPORT' | 'SECURITY_VIOLATION' | 'UNAUTHORIZED';
  resourceType: string;
  resourceId?: string;
  changes?: any;
  metadata?: any;
}

/**
 * Fires an audit log entry to Supabase.
 * This is designed to be non-blocking - it doesn't await the database call.
 */
export const auditLog = (options: AuditLogOptions) => {
  const {
    academyId,
    actorId,
    actorEmail,
    action,
    resourceType,
    resourceId,
    changes,
    metadata
  } = options;

  // We intentionally do NOT await this to avoid blocking the response
  supabase
    .from('audit_logs')
    .insert([
      {
        academy_id: academyId,
        actor_id: actorId,
        actor_email: actorEmail,
        action,
        resource_type: resourceType,
        resource_id: resourceId,
        changes,
        metadata: {
          ...metadata,
          timestamp: new Date().toISOString()
        }
      }
    ])
    .then(
      ({ error }) => {
        if (error) {
          console.error(`[AuditLog Error] Failed to log action ${action} for tenant ${academyId}:`, error.message);
        }
      },
      (err: any) => {
        console.error(`[AuditLog Critical] Unexpected error during logging:`, err);
      }
    );
};
