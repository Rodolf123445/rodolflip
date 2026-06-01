import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import {
  fetchAdminSiteConfig,
  updateAdminSiteConfig,
  type AdminSiteConfig,
  type PaymentMethod,
} from '@/lib/admin';
import { useAdminGuard } from '@/hooks/useAdminGuard';
import { isSuperAdmin } from '@/lib/admin-access';

export const Route = createFileRoute('/admin/settings')({
  head: () => ({ meta: [{ title: 'Admin — Configuración' }] }),
  component: AdminSettingsPage,
});

function AdminSettingsPage() {
  const { ready, user } = useAdminGuard();
  const superAdmin = isSuperAdmin(user);
  const [config, setConfig] = useState<AdminSiteConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [paymentJson, setPaymentJson] = useState('');

  useEffect(() => {
    if (!ready) return;
    if (!superAdmin) return;
    fetchAdminSiteConfig()
      .then((data) => {
        setConfig(data);
        setPaymentJson(JSON.stringify(data.paymentMethods ?? [], null, 2));
      })
      .catch(() => setError('No se pudo cargar la configuración.'))
      .finally(() => setLoading(false));
  }, [ready, superAdmin]);

  const save = async () => {
    if (!config || !superAdmin) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    let paymentMethods: PaymentMethod[] = [];
    try {
      paymentMethods = JSON.parse(paymentJson) as PaymentMethod[];
    } catch {
      setError('JSON de métodos de pago inválido.');
      setSaving(false);
      return;
    }
    try {
      const updated = await updateAdminSiteConfig({
        siteName: config.siteName,
        logoUrl: config.logoUrl,
        steamLoginEnabled: config.steamLoginEnabled,
        paymentMethods,
        generalSettings: config.generalSettings,
      });
      setConfig(updated);
      setMessage('Configuración guardada.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  if (!ready) return null;

  if (!superAdmin) {
    return (
      <div>
        <h2 className="font-display text-xl font-bold">Configuración</h2>
        <p className="mt-4 text-sm text-muted-foreground">
          Solo Super Admin puede editar la configuración general del sitio. Puedes ver y editar contenido en el panel Strapi.
        </p>
      </div>
    );
  }

  if (loading || !config) {
    return <p className="text-muted-foreground">Cargando…</p>;
  }

  return (
    <div className="max-w-xl space-y-6">
      <h2 className="font-display text-xl font-bold">Configuración del sitio</h2>
      <p className="text-sm text-muted-foreground">Nombre, logo, Steam Login y métodos de pago.</p>

      {error && <p className="text-sm text-destructive">{error}</p>}
      {message && <p className="text-sm" style={{ color: 'var(--cyan)' }}>{message}</p>}

      <label className="block text-sm">
        Nombre del sitio
        <input
          value={config.siteName}
          onChange={(e) => setConfig((c) => c && { ...c, siteName: e.target.value })}
          className="mt-1 w-full rounded-lg border bg-transparent px-3 py-2"
          style={{ borderColor: 'var(--border)' }}
        />
      </label>

      <label className="block text-sm">
        URL del logo
        <input
          value={config.logoUrl}
          onChange={(e) => setConfig((c) => c && { ...c, logoUrl: e.target.value })}
          className="mt-1 w-full rounded-lg border bg-transparent px-3 py-2"
          style={{ borderColor: 'var(--border)' }}
        />
      </label>
      {config.logoUrl && (
        <img src={config.logoUrl} alt="Logo preview" className="h-12 object-contain" />
      )}

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={config.steamLoginEnabled}
          onChange={(e) => setConfig((c) => c && { ...c, steamLoginEnabled: e.target.checked })}
        />
        Steam Login habilitado
      </label>

      <label className="block text-sm">
        Métodos de pago (JSON)
        <textarea
          value={paymentJson}
          onChange={(e) => setPaymentJson(e.target.value)}
          rows={8}
          className="mt-1 w-full rounded-lg border bg-transparent px-3 py-2 font-mono text-xs"
          style={{ borderColor: 'var(--border)' }}
          placeholder={'[{"id":"card","name":"Tarjeta","enabled":true}]'}
        />
      </label>

      <button
        type="button"
        disabled={saving}
        onClick={() => void save()}
        className="rounded-lg px-6 py-2 text-sm font-semibold disabled:opacity-50"
        style={{ background: 'var(--cyan)', color: 'oklch(0.12 0.05 240)' }}
      >
        {saving ? 'Guardando…' : 'Guardar configuración'}
      </button>
    </div>
  );
}
