import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { ShakeWrap } from '@/components/ShakeWrap';
import { fetchLiveDrops } from '@/lib/live-drops';
import { useStore } from '@/lib/store';
import type { LiveDrop } from '@/lib/types';

const GUEST_PROFILE_TOAST = 'Inicia sesión con Steam para ver perfiles';
const POLL_MS = 5_000;
const MAX_DROPS = 8;

function LiveDropCard({
  drop,
  isLoggedIn,
  shakeNonce,
  onProfileBlocked,
}: {
  drop: LiveDrop;
  isLoggedIn: boolean;
  shakeNonce?: number;
  onProfileBlocked: (dropId: string) => void;
}) {
  const cardClass = `skin-card skin-card--drop rarity-${drop.skin.rarity} block w-full text-left transition hover:shadow-[0_0_18px_oklch(0.78_0.18_220/40%)]`;
  const cardBody = (
    <>
      <div className="flex items-center gap-3 p-3">
        <div className="skin-card__media">
          <img src={drop.skin.imageUrl || drop.skin.image} alt="" loading="lazy" decoding="async" className="skin-card__img" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-bold uppercase">{drop.skin.weapon}</div>
          <div className="truncate text-[11px] text-muted-foreground">{drop.skin.name}</div>
          <div className="mt-0.5 text-xs font-semibold" style={{ color: 'var(--cyan)' }}>
            ${drop.skin.priceUsd.toFixed(2)}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 border-t px-3 py-2" style={{ borderColor: 'var(--border)' }}>
        <img
          src={drop.user.avatar}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-6 w-6 rounded-full border"
          style={{ borderColor: 'var(--cyan)' }}
        />
        <span className="min-w-0 flex-1 truncate text-xs font-semibold">{drop.user.name}</span>
      </div>
    </>
  );

  if (isLoggedIn) {
    return (
      <Link to="/u/$name" params={{ name: drop.user.name }} className={cardClass}>
        {cardBody}
      </Link>
    );
  }

  return (
    <ShakeWrap shakeNonce={shakeNonce} className="block w-full">
      <button type="button" className={cardClass} onClick={() => onProfileBlocked(drop.id)}>
        {cardBody}
      </button>
    </ShakeWrap>
  );
}

export function LiveDropsSidebar() {
  const { isLoggedIn } = useStore();
  const [drops, setDrops] = useState<LiveDrop[]>([]);
  const [loading, setLoading] = useState(true);
  const [shakeById, setShakeById] = useState<Record<string, number>>({});
  const lastValid = useRef<LiveDrop[]>([]);

  const onProfileBlocked = useCallback((dropId: string) => {
    toast.error(GUEST_PROFILE_TOAST);
    setShakeById((s) => ({ ...s, [dropId]: (s[dropId] ?? 0) + 1 }));
  }, []);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await fetchLiveDrops(MAX_DROPS);
        if (cancelled) return;
        lastValid.current = data;
        setDrops(data);
      } catch {
        if (!cancelled) setDrops(lastValid.current);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    const intervalId = setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, []);

  const showLoading = loading && drops.length === 0;
  const showEmpty = !loading && drops.length === 0;

  return (
    <aside
      className="live-drops-sidebar hidden w-72 shrink-0 border-r lg:sticky lg:top-16 lg:block lg:max-h-[calc(100vh-4rem)] lg:overflow-y-auto"
      style={{ borderColor: 'var(--border)', background: 'oklch(0.2 0.05 245 / 60%)' }}>
      <div className="px-4 pb-4 pt-6">
        <div className="mb-4 px-0.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Live Drops
        </div>
        {showLoading && (
          <div className="px-0.5 text-xs text-muted-foreground">Cargando...</div>
        )}
        {showEmpty && (
          <div className="px-0.5 text-xs text-muted-foreground">Sin actividad reciente</div>
        )}
        <AnimatePresence initial={false}>
          {drops.map((d) => (
            <motion.div
              key={d.id}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.22 }}
              className="mb-3 overflow-hidden">
              <LiveDropCard
                drop={d}
                isLoggedIn={isLoggedIn}
                shakeNonce={shakeById[d.id]}
                onProfileBlocked={onProfileBlocked}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </aside>
  );
}
