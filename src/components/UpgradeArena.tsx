import { useEffect, useRef } from 'react';
import { motion, useSpring, useTransform } from 'framer-motion';
import { formatChance } from '@/lib/upgrade';
import type { Skin } from '@/lib/types';

const UPGRADE_SPIN_DURATION_S = 4;
const UPGRADE_SPIN_EASE: [number, number, number, number] = [0.12, 0.82, 0.18, 1];

export function SkinSlot({ skin, placeholder, className, frozen }: {
  skin: Skin | null;
  placeholder: string;
  className?: string;
  /** Durante el giro: sin escala, sin animaciones decorativas */
  frozen?: boolean;
}) {
  return (
    <div
      className={`relative mx-auto aspect-square w-full max-w-[320px] ${frozen ? 'upgrade-slot--frozen' : ''} ${className ?? ''}`}
    >
      <div className="conic-glow absolute -inset-1.5 rounded-xl opacity-60 blur-lg" />
      <div
        className="animate-ring-pulse absolute inset-0 rounded-2xl border-2"
        style={{
          borderColor: 'var(--cyan)',
          boxShadow: '0 0 40px oklch(0.78 0.18 220 / 55%), inset 0 0 30px oklch(0.78 0.18 220 / 25%)',
        }}
      />
      <div className="hex-grid-bg absolute inset-[6px] rounded-2xl opacity-50" />
      <div
        className="absolute inset-2 animate-orbit rounded-xl border"
        style={{ borderColor: 'oklch(0.78 0.18 220 / 55%)', borderStyle: 'dashed' }}
      />
      <div
        className="absolute inset-5 animate-orbit-reverse rounded-lg border"
        style={{ borderColor: 'oklch(0.85 0.2 215 / 45%)' }}
      />
      {[
        'top-1 left-1 border-l-2 border-t-2 rounded-tl-md',
        'top-1 right-1 border-r-2 border-t-2 rounded-tr-md',
        'bottom-1 left-1 border-l-2 border-b-2 rounded-bl-md',
        'bottom-1 right-1 border-r-2 border-b-2 rounded-br-md',
      ].map((cls) => (
        <div key={cls} className={`absolute h-4 w-4 ${cls}`} style={{ borderColor: 'var(--cyan-glow)' }} />
      ))}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
        <div
          className="animate-shimmer absolute inset-y-0 -left-1/4 w-1/3"
          style={{ background: 'linear-gradient(90deg, transparent, oklch(0.95 0.18 215 / 35%), transparent)' }}
        />
      </div>
      <div className="absolute inset-0 flex items-center justify-center p-5">
        {skin ? (
          frozen ? (
            <img
              src={skin.imageUrl}
              alt={skin.name}
              className="max-h-full max-w-full object-contain drop-shadow-[0_0_28px_oklch(0.78_0.18_220/0.85)]"
            />
          ) : (
            <motion.img
              key={skin.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25 }}
              src={skin.imageUrl}
              alt={skin.name}
              className="max-h-full max-w-full object-contain drop-shadow-[0_0_28px_oklch(0.78_0.18_220/0.85)]"
            />
          )
        ) : (
          <div className="flex flex-col items-center gap-2 text-center">
            <div className="font-display text-xl font-bold opacity-30" style={{ color: 'var(--cyan)' }}>+</div>
            <div className="text-xs uppercase tracking-widest text-muted-foreground">{placeholder}</div>
          </div>
        )}
      </div>
      {skin && (
        <div className="absolute bottom-2 left-0 right-0 px-3 text-center">
          <div className="truncate font-display text-xs font-bold uppercase tracking-wider">{skin.weapon}</div>
          <div
            className="mt-0.5 inline-block rounded-full border px-1.5 py-px text-[9px] font-semibold"
            style={{
              borderColor: 'var(--cyan)',
              color: 'var(--cyan)',
              background: 'oklch(0.78 0.18 220 / 10%)',
            }}
          >
            ${skin.priceUsd.toFixed(2)}
          </div>
        </div>
      )}
    </div>
  );
}

export function ChanceDial({
  chance,
  rotation,
  spinning,
  spinOutcome,
  onSpinAnimationEnd,
}: {
  chance: number;
  rotation: number;
  spinning?: boolean;
  /** Resultado visible en el centro solo tras detenerse el giro */
  spinOutcome?: 'win' | 'lose' | null;
  onSpinAnimationEnd?: () => void;
}) {
  const circumference = 2 * Math.PI * 78;
  const springChance = useSpring(chance, { stiffness: 140, damping: 24, mass: 0.55 });
  const spinningRef = useRef(false);

  useEffect(() => {
    springChance.set(chance);
  }, [chance, springChance]);

  useEffect(() => {
    spinningRef.current = !!spinning;
  }, [spinning]);

  const strokeDasharray = useTransform(springChance, (v) => {
    const s = (Math.max(0, Math.min(100, v)) / 100) * circumference;
    return `${s} ${circumference}`;
  });
  const ticks = Array.from({ length: 60 }, (_, i) => i);

  return (
    <div className={`relative mx-auto h-[300px] w-[300px] shrink-0 ${spinning ? 'upgrade-dial--charging' : ''}`}>
      <div className="conic-glow absolute -inset-2 rounded-full opacity-40 blur-md" />

      <svg viewBox="0 0 240 240" className="animate-orbit-reverse absolute inset-0">
        <circle
          cx="120"
          cy="120"
          r="112"
          fill="none"
          stroke="oklch(0.78 0.18 220 / 35%)"
          strokeWidth="1"
          strokeDasharray="3 7"
        />
      </svg>

      <svg viewBox="0 0 240 240" className="absolute inset-0">
        {ticks.map((i) => {
          const angle = (i / 60) * 360;
          const isMajor = i % 5 === 0;
          return (
            <line
              key={i}
              x1="120"
              y1="14"
              x2="120"
              y2={isMajor ? 24 : 20}
              stroke={isMajor ? 'var(--cyan-glow)' : 'oklch(0.78 0.18 220 / 40%)'}
              strokeWidth={isMajor ? 2 : 1}
              transform={`rotate(${angle} 120 120)`}
            />
          );
        })}
      </svg>

      <svg viewBox="0 0 240 240" className="absolute inset-0 -rotate-90">
        <defs>
          <linearGradient id="dialGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(0.7 0.18 220)" />
            <stop offset="100%" stopColor="oklch(0.92 0.2 200)" />
          </linearGradient>
        </defs>
        <circle cx="120" cy="120" r="78" fill="none" stroke="oklch(0.3 0.05 240)" strokeWidth="8" />
        <motion.circle
          cx="120"
          cy="120"
          r="78"
          fill="none"
          stroke="url(#dialGrad)"
          strokeWidth="8"
          strokeLinecap="round"
          style={{
            strokeDasharray,
            filter: 'drop-shadow(0 0 6px var(--cyan))',
          }}
        />
        <circle cx="120" cy="120" r="62" fill="none" stroke="oklch(0.78 0.18 220 / 25%)" strokeWidth="1" />
      </svg>

      <motion.div
        className="upgrade-pointer absolute inset-0"
        initial={false}
        animate={{ rotate: rotation }}
        transition={
          spinning
            ? { duration: UPGRADE_SPIN_DURATION_S, ease: UPGRADE_SPIN_EASE }
            : { duration: 0 }
        }
        onAnimationComplete={() => {
          if (!spinningRef.current) return;
          onSpinAnimationEnd?.();
        }}
      >
        <svg viewBox="0 0 240 240" className="absolute inset-0" aria-hidden>
          <polygon points="120,30 112,50 128,50" fill="var(--cyan-glow)" />
          <circle cx="120" cy="44" r="2.5" fill="var(--cyan-glow)" />
        </svg>
      </motion.div>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="upgrade-dial__center">
          {spinOutcome === 'win' ? (
            <div className="upgrade-dial__outcome upgrade-dial__outcome--win">Ganado</div>
          ) : spinOutcome === 'lose' ? (
            <div className="upgrade-dial__outcome upgrade-dial__outcome--lose">Perdido</div>
          ) : (
            <>
              <div className="upgrade-dial__center-value font-display text-3xl font-black tracking-tight">
                {formatChance(chance)}
              </div>
              <div className="mt-0.5 text-[10px] uppercase tracking-[0.28em] text-muted-foreground">Probabilidad</div>
              <div className="mt-1.5 h-px w-8" style={{ background: 'var(--gradient-cyan)' }} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
