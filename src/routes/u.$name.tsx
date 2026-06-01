import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Layout } from "@/components/Layout";
import { SkinCard } from "@/components/SkinCard";
import { fetchRandomSkinsSample } from "@/lib/strapi";
import type { Skin } from "@/lib/types";
import { Plus, Package, Clock, ChevronUp, BarChart3 } from "lucide-react";

export const Route = createFileRoute("/u/$name")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.name} — Perfil · Rodolflip` },
      { name: "description", content: `Perfil público de ${params.name} en Rodolflip.` },
    ],
  }),
  component: PublicProfile,
});

function seed(str: string) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let state = h >>> 0;
  return () => {
    state |= 0; state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Tab = 'inv' | 'items' | 'upgrades';

function PublicProfile() {
  const { name } = Route.useParams();
  const [sampleSkins, setSampleSkins] = useState<Skin[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('inv');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const skins = await fetchRandomSkinsSample(24);
        if (mounted) setSampleSkins(skins);
      } catch {
        if (mounted) setSampleSkins([]);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, [name]);

  const data = useMemo(() => {
    if (sampleSkins.length === 0) return null;
    const rnd = seed(name);
    const avatar = `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(name)}`;
    const id = String(100000 + Math.floor(rnd() * 899999));
    const balance = +(rnd() * 800).toFixed(2);
    const withdrawn = +(rnd() * 4000).toFixed(2);
    const upgradesCount = 20 + Math.floor(rnd() * 480);
    const bestDrop = +(20 + rnd() * 1500).toFixed(2);
    const wins = Math.floor(upgradesCount * (0.25 + rnd() * 0.35));

    const inv: Skin[] = Array.from({ length: 6 + Math.floor(rnd() * 8) }).map(
      () => sampleSkins[Math.floor(rnd() * sampleSkins.length)],
    );

    const history = Array.from({ length: 6 }).map((_, i) => {
      const from = sampleSkins[Math.floor(rnd() * sampleSkins.length)];
      const to = sampleSkins[Math.floor(rnd() * sampleSkins.length)];
      const mult = [1.5, 2, 3, 5, 10, 20][Math.floor(rnd() * 6)];
      const success = rnd() > 0.45;
      const chance = (100 / mult) * 0.95;
      return {
        id: `${name}-h-${i}`,
        from, to, mult, success, chance,
        date: new Date(Date.now() - i * 86400000 - rnd() * 1e9).toISOString(),
      };
    });

    return { avatar, id, balance, withdrawn, upgradesCount, bestDrop, wins, inv, history };
  }, [name, sampleSkins]);

  if (loading || !data) {
    return (
      <Layout>
        <div className="mx-auto max-w-6xl px-6 py-8">
          <div className="flex min-h-[300px] items-center justify-center rounded-xl border p-4 text-sm text-muted-foreground"
            style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 40%)' }}>
            Cargando...
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mx-auto max-w-6xl px-6 py-8">
        <Link to="/" className="mb-6 inline-block text-xs uppercase tracking-widest text-muted-foreground transition hover:text-[var(--cyan)]">
          ← Volver
        </Link>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border p-5" style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 60%)' }}>
            <div className="flex gap-4">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg border-2"
                style={{ borderColor: 'var(--cyan)', boxShadow: '0 0 20px oklch(0.78 0.18 220 / 40%)' }}>
                <img src={data.avatar} alt="" className="h-full w-full rounded-md object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-lg font-bold">{name}</div>
                <div className="text-xs text-muted-foreground">ID {data.id}</div>
                <div className="mt-3">
                  <span className="rounded-md border px-2 py-1 text-[10px] uppercase tracking-widest"
                    style={{ borderColor: 'var(--cyan)', color: 'var(--cyan)' }}>
                    Perfil público
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-end justify-between">
              <div>
                <div className="flex items-center gap-1 font-display text-2xl font-bold">
                  {data.balance.toFixed(2)} <Plus className="h-4 w-4" style={{ color: 'var(--cyan)' }} />
                </div>
                <div className="text-xs text-muted-foreground">Saldo del jugador</div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border p-5" style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 60%)' }}>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Mejor caída</span>
              <span className="font-display font-bold">{data.bestDrop.toFixed(2)} +</span>
            </div>
            <div className="my-6 flex h-32 items-center justify-center">
              <div className="flex h-24 w-28 items-center justify-center rounded-lg border"
                style={{ borderColor: 'var(--cyan)', background: 'oklch(0.78 0.18 220 / 5%)' }}>
                <Package className="h-10 w-10" style={{ color: 'var(--cyan)' }} />
              </div>
            </div>
            <div className="text-center text-xs text-muted-foreground">
              Su mejor drop hasta ahora
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 60%)' }}>
              <div className="text-xs text-muted-foreground">Retirado:</div>
              <div className="flex items-center gap-1 font-display text-xl font-bold">
                {data.withdrawn.toFixed(2)} <Plus className="h-4 w-4" style={{ color: 'var(--cyan)' }} />
              </div>
            </div>
            <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 60%)' }}>
              <div className="text-xs text-muted-foreground">Mejoras realizadas:</div>
              <div className="flex items-center gap-2">
                <ChevronUp className="h-5 w-5" style={{ color: 'var(--cyan)' }} />
                <span className="font-display text-xl font-bold">{data.upgradesCount}</span>
              </div>
            </div>
            <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 60%)' }}>
              <div className="text-xs text-muted-foreground">Victorias:</div>
              <div className="font-display text-xl font-bold" style={{ color: 'var(--success)' }}>{data.wins}</div>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-2 border-b" style={{ borderColor: 'var(--border)' }}>
          <TabBtn active={tab === 'inv'} onClick={() => setTab('inv')} icon={<Package className="h-4 w-4" />}>Inventario</TabBtn>
          <TabBtn active={tab === 'items'} onClick={() => setTab('items')} icon={<Clock className="h-4 w-4" />}>Historial de artículos</TabBtn>
          <TabBtn active={tab === 'upgrades'} onClick={() => setTab('upgrades')} icon={<ChevronUp className="h-4 w-4" />}>Historial de mejoras</TabBtn>
        </div>

        <div className="mt-6 min-h-[300px] rounded-xl border p-4" style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 40%)' }}>
          {tab === 'inv' && (
            <div className="grid grid-cols-4 gap-3 md:grid-cols-6 lg:grid-cols-8">
              {data.inv.map((s, i) => <SkinCard key={i} skin={s} size="sm" />)}
            </div>
          )}
          {tab === 'items' && (
            <div className="grid grid-cols-4 gap-3 md:grid-cols-6 lg:grid-cols-8">
              {data.inv.slice(0, 6).map((s, i) => <SkinCard key={i} skin={s} size="sm" />)}
            </div>
          )}
          {tab === 'upgrades' && (
            <div className="space-y-2">
              {data.history.map((h) => (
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
                  <div className="rounded-md px-2 py-1 text-xs font-bold"
                    style={{ color: h.success ? 'var(--success)' : 'var(--destructive)' }}>
                    {h.success ? 'VICTORIA' : 'DERROTA'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-8">
          <h3 className="mb-3 flex items-center gap-2 font-display text-sm uppercase tracking-widest">
            <BarChart3 className="h-4 w-4" style={{ color: 'var(--cyan)' }} /> Estadísticas
          </h3>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Mejoras totales" value={data.upgradesCount} />
            <Stat label="Mejor caída" value={`$${data.bestDrop.toFixed(2)}`} />
            <Stat label="Saldo" value={`$${data.balance.toFixed(2)}`} />
            <Stat label="Retirado" value={`$${data.withdrawn.toFixed(2)}`} />
          </div>
        </div>
      </div>
    </Layout>
  );
}

function TabBtn({ children, active, onClick, icon }: { children: React.ReactNode; active: boolean; onClick: () => void; icon: React.ReactNode }) {
  return (
    <button onClick={onClick}
      className="flex items-center gap-2 border-b-2 px-4 py-2 text-sm font-semibold transition"
      style={{ borderColor: active ? 'var(--cyan)' : 'transparent', color: active ? 'var(--cyan)' : 'var(--muted-foreground)' }}>
      {icon}{children}
    </button>
  );
}
function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 60%)' }}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-display text-xl font-bold">{value}</div>
    </div>
  );
}
