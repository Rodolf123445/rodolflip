import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import {
  createAdminLiveDrop,
  deleteAdminLiveDrop,
  featureAdminLiveDrop,
  fetchAdminLiveDrops,
  updateAdminLiveDrop,
  type AdminLiveDrop,
} from '@/lib/admin';
import { useAdminGuard } from '@/hooks/useAdminGuard';

export const Route = createFileRoute('/admin/live-drops')({
  head: () => ({ meta: [{ title: 'Admin — Live Drops' }] }),
  component: AdminLiveDropsPage,
});

const EMPTY_FORM = {
  username: '',
  avatar: '',
  skinId: '',
  skinName: '',
  skinWeapon: '',
  skinImageUrl: '',
  skinPriceUsd: '10',
  skinRarity: 'rare',
  skinMarketHashName: '',
  multiplier: '2',
  isFeatured: false,
};

function AdminLiveDropsPage() {
  const { ready } = useAdminGuard();
  const [drops, setDrops] = useState<AdminLiveDrop[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setDrops(await fetchAdminLiveDrops());
    } catch {
      setError('No se pudieron cargar los live drops.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (ready) void load();
  }, [ready]);

  const submit = async () => {
    setError(null);
    const payload = {
      ...form,
      skinPriceUsd: Number(form.skinPriceUsd),
      multiplier: Number(form.multiplier),
    };
    try {
      if (editingId) {
        await updateAdminLiveDrop(editingId, payload);
      } else {
        await createAdminLiveDrop(payload);
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al guardar.');
    }
  };

  const startEdit = (drop: AdminLiveDrop) => {
    setEditingId(drop.id);
    setForm({
      username: drop.username,
      avatar: drop.avatar,
      skinId: drop.skinId,
      skinName: drop.skinName,
      skinWeapon: drop.skinWeapon,
      skinImageUrl: drop.skinImageUrl,
      skinPriceUsd: String(drop.skinPriceUsd),
      skinRarity: drop.skinRarity,
      skinMarketHashName: drop.skinMarketHashName,
      multiplier: String(drop.multiplier),
      isFeatured: drop.isFeatured,
    });
  };

  if (!ready) return null;

  return (
    <div className="space-y-6">
      <h2 className="font-display text-xl font-bold">Live Drops</h2>
      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border)' }}>
        <h3 className="text-sm font-semibold">{editingId ? 'Editar' : 'Crear'} Live Drop manual</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(EMPTY_FORM) as (keyof typeof EMPTY_FORM)[]).map((key) =>
            key === 'isFeatured' ? (
              <label key={key} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => setForm((f) => ({ ...f, isFeatured: e.target.checked }))}
                />
                Destacado
              </label>
            ) : (
              <input
                key={key}
                placeholder={key}
                value={String(form[key])}
                onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                className="rounded border bg-transparent px-2 py-1 text-xs"
                style={{ borderColor: 'var(--border)' }}
              />
            ),
          )}
        </div>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => void submit()} className="rounded-lg px-4 py-2 text-sm font-semibold" style={{ background: 'var(--cyan)', color: 'oklch(0.12 0.05 240)' }}>
            {editingId ? 'Actualizar' : 'Crear'}
          </button>
          {editingId && (
            <button type="button" onClick={() => { setEditingId(null); setForm(EMPTY_FORM); }} className="rounded-lg border px-4 py-2 text-sm" style={{ borderColor: 'var(--border)' }}>
              Cancelar
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--border)' }}>
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-left" style={{ background: 'oklch(0.22 0.05 245 / 60%)' }}>
              <th className="px-3 py-2">Usuario / Skin</th>
              <th className="px-3 py-2">×</th>
              <th className="px-3 py-2">Destacado</th>
              <th className="px-3 py-2">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={4} className="px-3 py-4">Cargando…</td></tr>}
            {!loading && drops.map((drop) => (
              <tr key={drop.id} className="border-t" style={{ borderColor: 'var(--border)' }}>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <img src={drop.skinImageUrl} alt="" className="h-8 w-8 object-contain" />
                    <div>
                      <div>{drop.username}</div>
                      <div className="text-xs text-muted-foreground">{drop.skinWeapon} | {drop.skinName}</div>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2">{drop.multiplier}x</td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    onClick={() => void featureAdminLiveDrop(drop.id, !drop.isFeatured).then(load)}
                    className="text-xs"
                    style={{ color: drop.isFeatured ? 'var(--cyan)' : undefined }}
                  >
                    {drop.isFeatured ? '★ Destacado' : 'Marcar destacado'}
                  </button>
                </td>
                <td className="px-3 py-2">
                  <div className="flex gap-2">
                    <button type="button" onClick={() => startEdit(drop)} className="text-xs hover:underline">Editar</button>
                    <button
                      type="button"
                      onClick={() => void deleteAdminLiveDrop(drop.id).then(load)}
                      className="text-xs text-destructive hover:underline"
                    >
                      Eliminar
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
