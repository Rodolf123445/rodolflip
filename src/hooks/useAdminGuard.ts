import { useEffect } from 'react';

import { isStaffUser } from '@/lib/admin-access';
import { useStore } from '@/lib/store';

export function useAdminGuard() {
  const { user, isLoggedIn, authLoading } = useStore();

  useEffect(() => {
    if (authLoading) return;
    if (!isLoggedIn || !isStaffUser(user)) {
      window.location.replace('/');
    }
  }, [authLoading, isLoggedIn, user]);

  return {
    ready: !authLoading && isLoggedIn && isStaffUser(user),
    user,
    isSuperAdmin: user.role === 'super_admin',
  };
}
