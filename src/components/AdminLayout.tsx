import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { Layout } from '@/components/Layout';
import { isSuperAdmin } from '@/lib/admin-access';
import { useStore } from '@/lib/store';

const NAV = [
  { to: '/admin/users', label: 'Usuarios' },
  { to: '/admin/stats', label: 'Estadísticas' },
  { to: '/admin/live-drops', label: 'Live Drops' },
  { to: '/admin/settings', label: 'Configuración', superOnly: true },
] as const;

export function AdminLayout({ children }: { children?: ReactNode }) {
  const { user } = useStore();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const superAdmin = isSuperAdmin(user);

  return (
    <Layout>
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-8 lg:flex-row">
        <aside
          className="shrink-0 rounded-xl border p-4 lg:w-56"
          style={{ borderColor: 'var(--border)', background: 'oklch(0.18 0.05 245 / 50%)' }}
        >
          <h1 className="font-display text-lg font-bold">Administración</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Rol: {user.role === 'super_admin' ? 'Super Admin' : 'Admin'}
          </p>
          <nav className="mt-4 flex flex-col gap-1">
            {NAV.filter((item) => !item.superOnly || superAdmin).map((item) => {
              const active = pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="rounded-md px-3 py-2 text-sm transition hover:bg-secondary"
                  style={active ? { color: 'var(--cyan)', background: 'oklch(0.25 0.06 245 / 60%)' } : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <p className="mt-6 text-xs text-muted-foreground">
            También puedes editar contenido en el panel Strapi (
            <code className="text-[10px]">/admin</code>
            ).
          </p>
        </aside>
        <main className="min-w-0 flex-1">{children ?? <Outlet />}</main>
      </div>
    </Layout>
  );
}
