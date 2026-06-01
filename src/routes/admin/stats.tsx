import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import { fetchAdminSiteStats, updateAdminSiteStats, type AdminSiteStats } from '@/lib/admin';
import { useAdminGuard } from '@/hooks/useAdminGuard';

export const Route = createFileRoute('/admin/stats')({
  head: () => ({ meta: [{ title: 'Admin — Estadísticas' }] }),
  component: AdminStatsPage,
});

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border px-4 py-3 text-sm" style={{ borderColor: 'var(--border)' }}>
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4" />
    </label>
  );
}

function AdminStatsPage() {
  const { ready } = useAdminGuard();
  const [stats, setStats] = useState<AdminSiteStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    fetchAdminSiteStats()
      .then(setStats)
      .catch(() => setError('No se pudieron cargar las estadísticas.'))
      .finally(() => setLoading(false));
  }, [ready]);

  const save = async (patch: Partial<AdminSiteStats>) => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await updateAdminSiteStats(patch);
      const full = await fetchAdminSiteStats();
      setStats(full);
      setMessage('Guardado.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  if (!ready || loading || !stats) {
    return <p className="text-muted-foreground">{loading ? 'Cargando…' : 'Sin datos'}</p>;
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold">Estadísticas del sitio</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Valores mostrados en el header: {stats.displayedOnlineUsers} en línea, {stats.displayedTotalUpgrades} mejoras.
          Real: {stats.realOnlineUsers} sesiones activas.
        </p>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      {message && <p className="text-sm" style={{ color: 'var(--cyan)' }}>{message}</p>}

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Usuarios en línea</h3>
        <Toggle label="Usar estadísticas reales (presencia)" checked={stats.useRealOnline} onChange={(v) => void save({ useRealOnline: v })} />
        <Toggle label="Usar estadísticas manuales" checked={stats.useManualOnline} onChange={(v) => void save({ useManualOnline: v })} />
        <label className="block text-sm">
          Valor manual mostrado
          <input
            type="number"
            min={0}
            defaultValue={stats.manualOnlineUsers}
            onBlur={(e) => void save({ manualOnlineUsers: Number(e.target.value) })}
            className="mt-1 w-full rounded-lg border bg-transparent px-3 py-2"
            style={{ borderColor: 'var(--border)' }}
          />
        </label>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Upgrade</h3>
        <label className="block text-sm">
          Margen del sitio (% restado de la chance base)
          <input
            type="number"
            min={0}
            max={50}
            step={0.1}
            defaultValue={stats.upgradeMarginPercent}
            onBlur={(e) => void save({ upgradeMarginPercent: Number(e.target.value) })}
            className="mt-1 w-full rounded-lg border bg-transparent px-3 py-2"
            style={{ borderColor: 'var(--border)' }}
          />
        </label>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Total de mejoras</h3>
        <Toggle label="Usar estadísticas reales (contador DB)" checked={stats.useRealUpgrades} onChange={(v) => void save({ useRealUpgrades: v })} />
        <Toggle label="Usar estadísticas manuales" checked={stats.useManualUpgrades} onChange={(v) => void save({ useManualUpgrades: v })} />
        <label className="block text-sm">
          Valor manual mostrado
          <input
            type="number"
            min={0}
            defaultValue={stats.manualTotalUpgrades}
            onBlur={(e) => void save({ manualTotalUpgrades: Number(e.target.value) })}
            className="mt-1 w-full rounded-lg border bg-transparent px-3 py-2"
            style={{ borderColor: 'var(--border)' }}
          />
        </label>
        <label className="block text-sm">
          Contador real en base de datos
          <input
            type="number"
            min={0}
            defaultValue={stats.totalUpgrades}
            onBlur={(e) => void save({ totalUpgrades: Number(e.target.value) })}
            className="mt-1 w-full rounded-lg border bg-transparent px-3 py-2"
            style={{ borderColor: 'var(--border)' }}
          />
        </label>
      </section>

      {saving && <p className="text-xs text-muted-foreground">Guardando…</p>}
    </div>
  );
}
