import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Layout } from "@/components/Layout";
import { InventoryWithdrawCard } from "@/components/InventoryWithdrawCard";
import { DepositModal } from "@/components/DepositModal";
import { useStore } from "@/lib/store";
import { fetchMyDeposits, type Deposit } from "@/lib/deposits";
import { Plus, Settings, LogOut, ChevronUp, Package, Clock, BarChart3, Wallet } from "lucide-react";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [{ title: "Perfil — Rodolflip" }] }),
  component: ProfilePage,
});

type Tab = 'inv' | 'items' | 'upgrades' | 'deposits';

function ProfilePage() {
  const { user, inventory, history, logout } = useStore();
  const [tab, setTab] = useState<Tab>('inv');
  const [promo, setPromo] = useState('');
  const [available, setAvailable] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [depositsLoading, setDepositsLoading] = useState(false);

  useEffect(() => {
    if (tab !== 'deposits') return;
    setDepositsLoading(true);
    fetchMyDeposits()
      .then(setDeposits)
      .catch(() => setDeposits([]))
      .finally(() => setDepositsLoading(false));
  }, [tab, depositOpen]);

  return (
    <Layout>
      <div className="mx-auto max-w-6xl px-6 py-8">
        {/* Top cards */}
        <div className="grid gap-4 md:grid-cols-3">
          {/* User card */}
          <div className="rounded-xl border p-5" style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 60%)' }}>
            <div className="flex gap-4">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg border-2"
                style={{ borderColor: 'var(--cyan)', boxShadow: '0 0 20px oklch(0.78 0.18 220 / 40%)' }}>
                <img src={user.avatar} alt="" className="h-full w-full rounded-md object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-lg font-bold">{user.name}</div>
                <div className="text-xs text-muted-foreground">SteamID {user.steamId}</div>
                <div className="mt-3 flex gap-2">
                  <button className="flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-secondary"
                    style={{ borderColor: 'var(--border)' }}><Settings className="h-3 w-3" />Configuración</button>
                  <button onClick={logout} className="flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-secondary"
                    style={{ borderColor: 'var(--border)' }}><LogOut className="h-3 w-3" />Cerrar sesión</button>
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-end justify-between">
              <div>
                <div className="flex items-center gap-1 font-display text-2xl font-bold">
                  {user.balance.toFixed(2)} <Plus className="h-4 w-4" style={{ color: 'var(--cyan)' }} />
                </div>
                <div className="text-xs text-muted-foreground">Saldo disponible</div>
              </div>
              <button onClick={() => setDepositOpen(true)}
                className="rounded-lg px-5 py-2 font-semibold text-sm"
                style={{ background: 'var(--gradient-cyan)', color: 'var(--primary-foreground)' }}>
                Depositar
              </button>
            </div>
          </div>

          {/* Best drop */}
          <div className="rounded-xl border p-5" style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 60%)' }}>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Mejor caída</span>
              <span className="font-display font-bold">{user.bestDrop.toFixed(2)} +</span>
            </div>
            <div className="my-6 flex h-32 items-center justify-center">
              <div className="flex h-24 w-28 items-center justify-center rounded-lg border"
                style={{ borderColor: 'var(--cyan)', background: 'oklch(0.78 0.18 220 / 5%)' }}>
                <Package className="h-10 w-10" style={{ color: 'var(--cyan)' }} />
              </div>
            </div>
            <div className="text-center text-xs text-muted-foreground">
              {user.bestDrop > 0 ? '¡Sigue mejorando!' : 'Sin caídas aún. ¡Abre cajas y obtén los mejores objetos!'}
            </div>
          </div>

          {/* Withdrawn + Upgrades + Promo */}
          <div className="space-y-4">
            <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 60%)' }}>
              <div className="text-xs text-muted-foreground">Retirado:</div>
              <div className="flex items-center gap-1 font-display text-xl font-bold">
                {user.withdrawn.toFixed(2)} <Plus className="h-4 w-4" style={{ color: 'var(--cyan)' }} />
              </div>
              <div className="mt-1 text-xs text-muted-foreground">0 artículos</div>
            </div>
            <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 60%)' }}>
              <div className="text-xs text-muted-foreground">Mejoras realizadas:</div>
              <div className="flex items-center gap-2">
                <ChevronUp className="h-5 w-5" style={{ color: 'var(--cyan)' }} />
                <span className="font-display text-xl font-bold">{user.upgradesCount}</span>
              </div>
            </div>
            <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 60%)' }}>
              <div className="mb-2 text-xs text-muted-foreground">Cupón personal</div>
              <div className="flex gap-2">
                <input value={promo} onChange={(e) => setPromo(e.target.value)}
                  placeholder="Ingresa el código de cupón"
                  className="min-w-0 flex-1 rounded-md border bg-transparent px-3 py-1.5 text-sm focus:outline-none focus:border-[color:var(--cyan)]"
                  style={{ borderColor: 'var(--border)' }} />
                <button className="rounded-md border px-4 text-sm hover:bg-secondary" style={{ borderColor: 'var(--border)' }}>Aplicar</button>
              </div>
              <div className="mt-2 text-[10px] text-muted-foreground">Tu código: <span style={{ color: 'var(--cyan)' }}>{user.promoCode}</span></div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-8 flex flex-wrap items-center gap-2 border-b" style={{ borderColor: 'var(--border)' }}>
          <TabBtn active={tab === 'inv'} onClick={() => setTab('inv')} icon={<Package className="h-4 w-4" />}>Inventario</TabBtn>
          <TabBtn active={tab === 'items'} onClick={() => setTab('items')} icon={<Clock className="h-4 w-4" />}>Historial de artículos</TabBtn>
          <TabBtn active={tab === 'upgrades'} onClick={() => setTab('upgrades')} icon={<ChevronUp className="h-4 w-4" />}>Historial de mejoras</TabBtn>
          <TabBtn active={tab === 'deposits'} onClick={() => setTab('deposits')} icon={<Wallet className="h-4 w-4" />}>Depósitos</TabBtn>
          <div className="ml-auto flex items-center gap-3 pb-2">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Disponible para venta
              <button onClick={() => setAvailable((v) => !v)}
                className={`h-5 w-9 rounded-full transition ${available ? '' : 'bg-secondary'}`}
                style={available ? { background: 'var(--cyan)' } : {}}>
                <span className={`block h-4 w-4 translate-y-0.5 rounded-full bg-white transition ${available ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
              </button>
            </label>
            <button className="rounded-md border px-4 py-1.5 text-sm hover:bg-secondary" style={{ borderColor: 'var(--cyan)', color: 'var(--cyan)' }}>
              Vender todo
            </button>
          </div>
        </div>

        <div className="mt-6 min-h-[300px] rounded-xl border p-4" style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 40%)' }}>
          {tab === 'inv' && (
            inventory.length === 0
              ? <Empty>Sin objetos en el inventario</Empty>
              : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {inventory.map((s) => <InventoryWithdrawCard key={s.id} skin={s} />)}
                </div>
          )}
          {tab === 'items' && <Empty>Sin historial todavía</Empty>}
          {tab === 'deposits' && (
            depositsLoading
              ? <Empty>Cargando depósitos…</Empty>
              : deposits.length === 0
                ? <Empty>Sin depósitos todavía</Empty>
                : <div className="space-y-2">
                    {deposits.map((d) => (
                      <div key={d.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm"
                        style={{ borderColor: 'var(--border)' }}>
                        <Wallet className="h-4 w-4 shrink-0" style={{ color: 'var(--cyan)' }} />
                        <div className="min-w-[120px] flex-1">
                          <div className="font-semibold capitalize">{d.methodId.replace(/-/g, ' ')}</div>
                          <div className="text-xs text-muted-foreground">
                            {d.createdAt ? new Date(d.createdAt).toLocaleString('es') : '—'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold" style={{ color: 'var(--cyan)' }}>
                            ${d.totalCredited.toFixed(2)}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            ${d.amount.toFixed(2)}
                            {d.bonusAmount > 0 ? ` + $${d.bonusAmount.toFixed(2)} bonus` : ''}
                          </div>
                        </div>
                        <DepositStatusBadge status={d.status} label={d.statusLabel} />
                      </div>
                    ))}
                  </div>
          )}
          {tab === 'upgrades' && (
            history.length === 0
              ? <Empty>Aún no has realizado mejoras</Empty>
              : <div className="space-y-2">
                  {history.map((h) => (
                    <div key={h.id} className="flex items-center gap-3 rounded-lg border p-3 text-sm"
                      style={{ borderColor: 'var(--border)' }}>
                      <img src={h.from.imageUrl} alt="" className="h-10 w-12 rounded object-cover" />
                      <ChevronUp className="h-4 w-4" style={{ color: 'var(--cyan)' }} />
                      <img src={h.to.imageUrl} alt="" className="h-10 w-12 rounded object-cover" />
                      <div className="flex-1">
                        <div className="font-semibold">{h.to.weapon} | {h.to.name}</div>
                        <div className="text-xs text-muted-foreground">{new Date(h.date).toLocaleString('es')}</div>
                      </div>
                      <div className="text-xs">{h.chance.toFixed(1)}%</div>
                      <div className={`rounded-md px-2 py-1 text-xs font-bold ${h.success ? '' : ''}`}
                        style={{ color: h.success ? 'var(--success)' : 'var(--destructive)' }}>
                        {h.success ? 'VICTORIA' : 'DERROTA'}
                      </div>
                    </div>
                  ))}
                </div>
          )}
        </div>

        {/* Stats */}
        <div className="mt-8">
          <h3 className="mb-3 flex items-center gap-2 font-display text-sm uppercase tracking-widest">
            <BarChart3 className="h-4 w-4" style={{ color: 'var(--cyan)' }} /> Estadísticas
          </h3>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Mejoras totales" value={user.upgradesCount} />
            <Stat label="Mejores caída" value={`$${user.bestDrop.toFixed(2)}`} />
            <Stat label="Saldo total" value={`$${user.balance.toFixed(2)}`} />
            <Stat label="Artículos retirados" value={user.withdrawn} />
          </div>
        </div>
        <div className="mt-6 text-center">
          <Link to="/" className="text-sm hover:underline" style={{ color: 'var(--cyan)' }}>← Volver al Upgrade</Link>
        </div>
      </div>
      <DepositModal open={depositOpen} onClose={() => setDepositOpen(false)} />
    </Layout>
  );
}

function TabBtn({ children, active, onClick, icon }: any) {
  return (
    <button onClick={onClick}
      className="flex items-center gap-2 border-b-2 px-4 py-2 text-sm font-semibold transition"
      style={{ borderColor: active ? 'var(--cyan)' : 'transparent', color: active ? 'var(--cyan)' : 'var(--muted-foreground)' }}>
      {icon}{children}
    </button>
  );
}
function Empty({ children }: any) {
  return <div className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">{children}</div>;
}
function Stat({ label, value }: { label: string; value: any }) {
  return (
    <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 60%)' }}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-display text-xl font-bold">{value}</div>
    </div>
  );
}

const DEPOSIT_STATUS_STYLE: Record<string, { color: string; bg: string }> = {
  pending: { color: 'var(--muted-foreground)', bg: 'oklch(0.5 0 0 / 15%)' },
  paid: { color: 'var(--success)', bg: 'oklch(0.65 0.2 145 / 15%)' },
  cancelled: { color: 'var(--muted-foreground)', bg: 'oklch(0.5 0 0 / 15%)' },
  failed: { color: 'var(--destructive)', bg: 'oklch(0.55 0.2 25 / 15%)' },
};

function DepositStatusBadge({ status, label }: { status: string; label: string }) {
  const style = DEPOSIT_STATUS_STYLE[status] ?? DEPOSIT_STATUS_STYLE.pending;
  return (
    <span className="rounded-md px-2 py-1 text-xs font-bold uppercase" style={{ color: style.color, background: style.bg }}>
      {label}
    </span>
  );
}