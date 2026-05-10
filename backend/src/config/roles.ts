/**
 * Hierarchical Role System
 * 
 * Each role inherits permissions from the roles below it.
 * Lower number = higher permission level.
 */
export const ROLES = {
  SUPER_ADMIN: 0,
  OWNER: 1,
  ADMIN: 2,
  SALES: 3,
  COACH: 4,
  STAFF: 5,
  PARENT: 10,
  STUDENT: 20
} as const;

export type RoleName = keyof typeof ROLES;

/**
 * Maps database/JWT role strings to internal RoleName
 */
export const mapRole = (roleStr: string | undefined): RoleName => {
  if (!roleStr) return 'STUDENT';
  
  const normalized = roleStr.toUpperCase().replace(/\s/g, '_');
  
  if (normalized === 'SUPER_ADMIN') return 'SUPER_ADMIN';
  if (normalized === 'OWNER') return 'OWNER';
  if (normalized === 'ADMIN') return 'ADMIN';
  if (normalized === 'SALES' || normalized === 'SALES_PERSON') return 'SALES';
  if (normalized === 'COACH') return 'COACH';
  if (normalized === 'STAFF') return 'STAFF';
  if (normalized === 'PARENT') return 'PARENT';
  
  return 'STUDENT';
};
