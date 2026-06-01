import { motion } from 'framer-motion';
import { useShakeDenied } from '@/hooks/useShakeDenied';
import type { Skin } from '@/lib/types';

export function SkinCard({ skin, selected, onSelect, onClick, size = 'md', shakeNonce }: {
  skin: Skin;
  selected?: boolean;
  onSelect?: (skin: Skin) => void;
  onClick?: () => void;
  size?: 'sm' | 'md';
  /** Increment to play `.shake-denied` (guest lock). */
  shakeNonce?: number;
}) {
  const ref = useShakeDenied(shakeNonce);

  return (
    <motion.button
      ref={ref}
      onClick={() => { onSelect?.(skin); onClick?.(); }}
      type="button"
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 380, damping: 26 }}
      className={`skin-card rarity-${skin.rarity} ${size === 'md' ? 'skin-card--md' : 'skin-card--sm'} ${selected ? 'selected' : ''} flex w-full flex-col p-2 text-left`}
    >
      <span className="skin-card__bg" aria-hidden />
      <span className="skin-card__grid" aria-hidden />
      <span className="skin-card__glow" aria-hidden />
      <span className="skin-card__shine" aria-hidden />
      <div className="relative mb-1 flex shrink-0 items-center justify-between text-xs leading-tight">
        <span className="font-bold" style={{ color: 'var(--cyan)' }}>${skin.priceUsd.toFixed(2)}</span>
      </div>
      <div className="skin-card__media">
        <img
          src={skin.imageUrl || skin.image}
          alt={skin.name}
          loading="lazy"
          decoding="async"
          className="skin-card__img relative z-10 drop-shadow-[0_6px_18px_oklch(var(--rarity-l,0.7_0.18_220)/45%)]"
        />
      </div>
      <div className="skin-card__meta pt-0.5">
        <div className="truncate text-xs font-semibold uppercase leading-tight">{skin.weapon}</div>
        <div className="truncate text-xs leading-tight text-muted-foreground">{skin.name}</div>
      </div>
    </motion.button>
  );
}
