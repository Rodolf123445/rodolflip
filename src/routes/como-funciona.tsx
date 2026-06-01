import { createFileRoute } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { Package, Target, Percent, Sparkles, Trophy, XCircle } from "lucide-react";

export const Route = createFileRoute("/como-funciona")({
  head: () => ({ meta: [{ title: "Cómo funciona — Rodolflip" }] }),
  component: HowItWorks,
});

const STEPS = [
  { icon: Package, title: 'Elige tu skin', desc: 'Selecciona un skin de tu inventario o usa tu saldo de cuenta.' },
  { icon: Target, title: 'Elige el objetivo', desc: 'Escoge el skin que quieres ganar de la tienda.' },
  { icon: Percent, title: 'Calcula tu chance', desc: 'El sistema calcula automáticamente la probabilidad según la diferencia de precio.' },
  { icon: Sparkles, title: 'Ajusta el multiplicador', desc: 'Modifica el chance o el multiplicador para personalizar el riesgo.' },
  { icon: Trophy, title: 'Si ganas', desc: 'Recibes el skin elegido directamente en tu inventario.' },
  { icon: XCircle, title: 'Si pierdes', desc: 'El skin o el saldo apostado se descuentan. ¡Siempre puedes volver a intentarlo!' },
];

function HowItWorks() {
  return (
    <Layout>
      <div className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="font-display text-4xl font-bold uppercase tracking-widest">Cómo funciona</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          El sistema Upgrade de Rodolflip te permite mejorar tus skins de CS2 apostando contra una probabilidad calculada.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {STEPS.map((s, i) => (
            <div key={i} className="group relative overflow-hidden rounded-xl border p-6 transition hover:-translate-y-1"
              style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 60%)' }}>
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg"
                style={{ background: 'var(--gradient-cyan)' }}>
                <s.icon className="h-6 w-6" style={{ color: 'var(--primary-foreground)' }} />
              </div>
              <div className="font-display text-lg font-bold uppercase">{i + 1}. {s.title}</div>
              <p className="mt-2 text-sm text-muted-foreground">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </Layout>
  );
}