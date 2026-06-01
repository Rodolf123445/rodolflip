import { createFileRoute, Outlet } from '@tanstack/react-router';

import { AdminLayout } from '@/components/AdminLayout';
import { useAdminGuard } from '@/hooks/useAdminGuard';

export const Route = createFileRoute('/admin/_layout')({
  component: AdminSectionLayout,
});

function AdminSectionLayout() {
  const { ready } = useAdminGuard();
  if (!ready) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
        Verificando acceso…
      </div>
    );
  }
  return (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  );
}
