import { useEffect, useRef, useState } from 'react';
import { Clock, DollarSign } from 'lucide-react';
import { toast } from 'sonner';
import type { InventoryItem } from '@/lib/types';
import { useStore } from '@/lib/store';
import { sellInventoryItem } from '@/lib/inventory';

const WITHDRAW_SECONDS = 5 * 60;

function fmt(s: number) {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export function InventoryWithdrawCard({ skin }: { skin: InventoryItem }) {
  const { withdrawSkin, setBalance, setInventory, play } = useStore();
  const [remaining, setRemaining] = useState<number | null>(null);
  const [sellPending, setSellPending] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  const start = () => {
    if (remaining !== null) return;
    setRemaining(WITHDRAW_SECONDS);
    timerRef.current = setInterval(() => {
      setRemaining((r) => {
        if (r === null) return r;
        if (r <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          withdrawSkin(skin.id);
          return 0;
        }
        return r - 1;
      });
    }, 1000);
  };

  const pending = remaining !== null && remaining > 0;

  const sell = async () => {
    if (pending || sellPending) return;
    setSellPending(true);
    try {
      const sold = await sellInventoryItem(skin.id);
      setBalance(sold.balance);
      setInventory(sold.inventory);
      play('sell');
      toast.success('Skin vendida', { description: `+$${skin.priceUsd.toFixed(2)}` });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo vender');
    } finally {
      setSellPending(false);
    }
  };

  return (
    <div className={`skin-card skin-card--sm rarity-${skin.rarity} flex w-full flex-col p-2 text-left`}>
      <span className="skin-card__bg" aria-hidden />
      <span className="skin-card__grid" aria-hidden />
      <span className="skin-card__glow" aria-hidden />
      <div className="relative mb-0.5 flex shrink-0 items-center justify-between text-[10px] leading-tight">
        <span className="font-bold" style={{ color: 'var(--cyan)' }}>${skin.priceUsd.toFixed(2)}</span>
      </div>
      <div className="skin-card__media">
        <img src={skin.imageUrl} alt={skin.name} loading="lazy" className="skin-card__img relative z-10" />
      </div>
      <div className="skin-card__meta pt-0.5">
        <div className="truncate text-[10px] font-semibold uppercase leading-tight">{skin.weapon}</div>
        <div className="truncate text-[10px] leading-tight text-muted-foreground">{skin.name}</div>
      </div>
      {pending ? (
        <div className="relative mt-2 flex items-center justify-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold"
          style={{ borderColor: 'var(--cyan)', color: 'var(--cyan)', background: 'oklch(0.78 0.18 220 / 10%)' }}>
          <Clock className="h-3 w-3 animate-pulse" />
          Espera {fmt(remaining!)}
        </div>
      ) : (
        <div className="relative mt-2 flex items-center gap-1">
          <button onClick={() => void sell()} disabled={sellPending} title="Vender"
            className="flex flex-1 items-center justify-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-bold uppercase tracking-wider transition hover:opacity-90 disabled:opacity-50"
            style={{ borderColor: 'var(--success)', color: 'var(--success)' }}>
            <DollarSign className="h-3 w-3" /> {sellPending ? '...' : 'Vender'}
          </button>
          <button onClick={start} title="Retirar"
            className="flex flex-1 items-center justify-center rounded-md px-1.5 py-1 text-[10px] font-bold uppercase tracking-wider transition hover:opacity-90"
            style={{ background: 'var(--gradient-cyan)', color: 'var(--primary-foreground)' }}>
            Retirar
          </button>
        </div>
      )}
    </div>
  );
}
