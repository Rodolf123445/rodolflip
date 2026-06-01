import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import {
  adminAddBalance,
  adminBanUser,
  adminChangeRole,
  adminGiveSkin,
  adminRemoveBalance,
  adminRemoveSkin,
  adminSetBalance,
  adminSetPageUser,
  adminUnbanUser,
  fetchAdminUsers,
  fetchUserInventory,
  type AdminInventoryItem,
  type AdminUser,
} from '@/lib/admin';
import { useAdminGuard } from '@/hooks/useAdminGuard';
import { isSuperAdmin } from '@/lib/admin-access';

export const Route = createFileRoute('/admin/users')({
  head: () => ({ meta: [{ title: 'Admin — Usuarios' }] }),
  component: AdminUsersPage,
});

function formatDate(value?: string) {
  if (!value) return '-';
  return new Date(value).toLocaleString('es-AR');
}

function AdminUsersPage() {
  const { ready, user: me } = useAdminGuard();
  const superAdmin = isSuperAdmin(me);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [amountByUser, setAmountByUser] = useState<Record<string, string>>({});
  const [balanceByUser, setBalanceByUser] = useState<Record<string, string>>({});
  const [busyByUser, setBusyByUser] = useState<Record<string, boolean>>({});
  const [inventoryUser, setInventoryUser] = useState<AdminUser | null>(null);
  const [inventory, setInventory] = useState<AdminInventoryItem[]>([]);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [giveSkinForm, setGiveSkinForm] = useState({
    skinId: '',
    skinName: '',
    skinWeapon: '',
    skinImageUrl: '',
    skinPriceUsd: '',
    skinRarity: 'common',
    skinMarketHashName: '',
  });

  useEffect(() => {
    if (!ready) return;
    let mounted = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchAdminUsers();
        if (mounted) setUsers(data);
      } catch {
        if (mounted) setError('No se pudieron cargar los usuarios.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [ready]);

  const patchUser = (next: AdminUser) => {
    setUsers((current) => current.map((item) => (String(item.id) === String(next.id) ? next : item)));
  };

  const withBusy = async (userId: string | number, action: () => Promise<AdminUser>) => {
    const key = String(userId);
    setBusyByUser((prev) => ({ ...prev, [key]: true }));
    setError(null);
    try {
      const updated = await action();
      patchUser(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo completar la acción.');
    } finally {
      setBusyByUser((prev) => ({ ...prev, [key]: false }));
    }
  };

  const getAmount = (userId: string | number) => {
    const parsed = Number(amountByUser[String(userId)] || 0);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const openInventory = async (user: AdminUser) => {
    setInventoryUser(user);
    setInventoryLoading(true);
    try {
      const items = await fetchUserInventory(user.id);
      setInventory(items);
    } catch {
      setError('No se pudo cargar el inventario.');
      setInventory([]);
    } finally {
      setInventoryLoading(false);
    }
  };

  const handleGiveSkin = async () => {
    if (!inventoryUser) return;
    try {
      const item = await adminGiveSkin(inventoryUser.id, {
        skinId: giveSkinForm.skinId,
        skinName: giveSkinForm.skinName,
        skinWeapon: giveSkinForm.skinWeapon,
        skinImageUrl: giveSkinForm.skinImageUrl,
        skinPriceUsd: Number(giveSkinForm.skinPriceUsd),
        skinRarity: giveSkinForm.skinRarity,
        skinMarketHashName: giveSkinForm.skinMarketHashName,
      });
      setInventory((prev) => [item, ...prev]);
      setGiveSkinForm({
        skinId: '',
        skinName: '',
        skinWeapon: '',
        skinImageUrl: '',
        skinPriceUsd: '',
        skinRarity: 'common',
        skinMarketHashName: '',
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo dar la skin.');
    }
  };

  const handleRemoveSkin = async (inventoryId: number) => {
    if (!inventoryUser) return;
    try {
      await adminRemoveSkin(inventoryUser.id, inventoryId);
      setInventory((prev) => prev.filter((i) => i.id !== inventoryId));
    } catch {
      setError('No se pudo quitar la skin.');
    }
  };

  if (!ready) return null;

  return (
    <div>
      <h2 className="font-display text-xl font-bold">Usuarios</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Ver, bloquear, balance, inventario y roles. Solo Super Admin asigna Admin/Super Admin.
      </p>

      {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

      <div className="mt-4 overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--border)' }}>
        <table className="min-w-full text-sm">
          <thead style={{ background: 'oklch(0.22 0.05 245 / 60%)' }}>
            <tr className="text-left">
              <th className="px-4 py-3">Usuario</th>
              <th className="px-4 py-3">Balance</th>
              <th className="px-4 py-3">Rol</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td className="px-4 py-6 text-muted-foreground" colSpan={5}>Cargando…</td>
              </tr>
            )}
            {!loading && users.map((user) => (
              <tr key={String(user.id)} className="border-t" style={{ borderColor: 'var(--border)' }}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <img src={user.avatar} alt="" className="h-8 w-8 rounded-full object-cover" />
                    <div>
                      <div>{user.username}</div>
                      <div className="text-xs text-muted-foreground">{user.steamId}</div>
                      <div className="text-xs text-muted-foreground">{formatDate(user.lastLogin)}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">${Number(user.balance || 0).toFixed(2)}</td>
                <td className="px-4 py-3">
                  <select
                    value={user.role}
                    disabled={busyByUser[String(user.id)] || (!superAdmin && (user.role === 'admin' || user.role === 'super_admin'))}
                    onChange={(e) => {
                      void withBusy(user.id, () => adminChangeRole(user.id, e.target.value as AdminUser['role']));
                    }}
                    className="rounded-md border bg-transparent px-2 py-1 text-xs"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <option value="user">user</option>
                    <option value="moderator">moderator</option>
                    <option value="admin">admin</option>
                    <option value="super_admin">super_admin</option>
                  </select>
                </td>
                <td className="px-4 py-3">{user.isBanned ? 'Bloqueado' : 'Activo'}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="+/-"
                      value={amountByUser[String(user.id)] ?? ''}
                      onChange={(e) => setAmountByUser((p) => ({ ...p, [String(user.id)]: e.target.value }))}
                      className="w-16 rounded border bg-transparent px-2 py-1 text-xs"
                      style={{ borderColor: 'var(--border)' }}
                    />
                    <button
                      type="button"
                      disabled={busyByUser[String(user.id)]}
                      onClick={() => void withBusy(user.id, () => adminAddBalance(user.id, getAmount(user.id)))}
                      className="rounded border px-2 py-1 text-xs hover:bg-secondary disabled:opacity-50"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      +$
                    </button>
                    <button
                      type="button"
                      disabled={busyByUser[String(user.id)]}
                      onClick={() => void withBusy(user.id, () => adminRemoveBalance(user.id, getAmount(user.id)))}
                      className="rounded border px-2 py-1 text-xs hover:bg-secondary disabled:opacity-50"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      -$
                    </button>
                    <input
                      type="number"
                      min={0}
                      placeholder="Balance"
                      value={balanceByUser[String(user.id)] ?? ''}
                      onChange={(e) => setBalanceByUser((p) => ({ ...p, [String(user.id)]: e.target.value }))}
                      className="w-20 rounded border bg-transparent px-2 py-1 text-xs"
                      style={{ borderColor: 'var(--border)' }}
                    />
                    <button
                      type="button"
                      disabled={busyByUser[String(user.id)]}
                      onClick={() => {
                        const bal = Number(balanceByUser[String(user.id)]);
                        if (!Number.isFinite(bal)) return;
                        void withBusy(user.id, () => adminSetBalance(user.id, bal));
                      }}
                      className="rounded border px-2 py-1 text-xs hover:bg-secondary"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      Fijar
                    </button>
                    {user.isBanned ? (
                      <button type="button" onClick={() => void withBusy(user.id, () => adminUnbanUser(user.id))} className="rounded border px-2 py-1 text-xs">Desbloquear</button>
                    ) : (
                      <button type="button" onClick={() => void withBusy(user.id, () => adminBanUser(user.id))} className="rounded border px-2 py-1 text-xs">Bloquear</button>
                    )}
                    <button type="button" onClick={() => void openInventory(user)} className="rounded border px-2 py-1 text-xs" style={{ borderColor: 'var(--cyan)', color: 'var(--cyan)' }}>
                      Inventario
                    </button>
                    <button
                      type="button"
                      onClick={() => void withBusy(user.id, () => adminSetPageUser(user.id, !user.isPageUser))}
                      className="rounded border px-2 py-1 text-xs"
                      style={{ borderColor: user.isPageUser ? 'var(--cyan)' : 'var(--border)' }}
                    >
                      Página: {user.isPageUser ? 'Sí' : 'No'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {inventoryUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setInventoryUser(null)}>
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border p-6"
            style={{ borderColor: 'var(--border)', background: 'oklch(0.16 0.05 240)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-bold">Inventario — {inventoryUser.username}</h3>
            {inventoryLoading ? (
              <p className="mt-4 text-sm text-muted-foreground">Cargando…</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {inventory.length === 0 && <li className="text-sm text-muted-foreground">Vacío</li>}
                {inventory.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-2 rounded border px-3 py-2 text-sm" style={{ borderColor: 'var(--border)' }}>
                    <div className="flex items-center gap-2">
                      <img src={item.skinImageUrl} alt="" className="h-10 w-10 object-contain" />
                      <span>{item.skinWeapon} | {item.skinName}</span>
                    </div>
                    <button type="button" onClick={() => void handleRemoveSkin(item.id)} className="text-xs text-destructive">Quitar</button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              {(['skinId', 'skinName', 'skinWeapon', 'skinImageUrl', 'skinPriceUsd', 'skinRarity', 'skinMarketHashName'] as const).map((key) => (
                <input
                  key={key}
                  placeholder={key}
                  value={giveSkinForm[key]}
                  onChange={(e) => setGiveSkinForm((f) => ({ ...f, [key]: e.target.value }))}
                  className="rounded border bg-transparent px-2 py-1 text-xs"
                  style={{ borderColor: 'var(--border)' }}
                />
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => void handleGiveSkin()} className="rounded-lg px-4 py-2 text-sm font-semibold" style={{ background: 'var(--cyan)', color: 'oklch(0.12 0.05 240)' }}>
                Dar skin
              </button>
              <button type="button" onClick={() => setInventoryUser(null)} className="rounded-lg border px-4 py-2 text-sm" style={{ borderColor: 'var(--border)' }}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
