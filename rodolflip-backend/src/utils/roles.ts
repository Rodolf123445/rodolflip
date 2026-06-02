export type StaffRole = 'admin' | 'super_admin';
export type UserRole = 'user' | 'moderator' | StaffRole;

export const STAFF_ROLES: StaffRole[] = ['admin', 'super_admin'];
export const PRIVILEGED_ROLES: UserRole[] = ['admin', 'super_admin'];

export function isStaffRole(role: unknown): role is StaffRole {
  return role === 'admin' || role === 'super_admin';
}

export function isPrivilegedRole(role: unknown): boolean {
  return role === 'admin' || role === 'super_admin';
}

export function canManageStaffRoles(actorRole: unknown): boolean {
  return actorRole === 'super_admin';
}
