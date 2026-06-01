import type { UserProfile } from './types';

export type StaffRole = 'admin' | 'super_admin';

export function isStaffUser(user: Pick<UserProfile, 'role'> | null | undefined): boolean {
  return user?.role === 'admin' || user?.role === 'super_admin';
}

export function isSuperAdmin(user: Pick<UserProfile, 'role'> | null | undefined): boolean {
  return user?.role === 'super_admin';
}
