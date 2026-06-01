import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Skin } from '@/lib/types';

export function ResultModal({ open, success, skin, onSave, onSell, onRetry, onClose }: {
  open: boolean; success: boolean; skin: Skin | null;
  onSave: () => void; onSell: () => void; onRetry: () => void; onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && skin && (
        <motion.div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose}>
          <motion.div onClick={(e: React.MouseEvent) => e.stopPropagation()}
            initial={{ scale: 0.7, y: 40, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 20 }}
            className="relative w-[420px] rounded-2xl border p-8 text-center"
            style={{
              borderColor: success ? 'var(--success)' : 'var(--destructive)',
              background: 'oklch(0.2 0.05 245)',
              boxShadow: success
                ? '0 0 80px oklch(0.75 0.2 150 / 60%)'
                : '0 0 80px oklch(0.65 0.25 25 / 50%)',
            }}>
            <div className="mb-2 font-display text-3xl font-bold uppercase"
              style={{ color: success ? 'var(--success)' : 'var(--destructive)' }}>
              {success ? 'Ganado' : 'Perdido'}
            </div>
            <div className="mb-4 text-sm text-muted-foreground">
              {success ? 'El skin ya está en tu inventario.' : 'La mejora ha fallado. ¡Suerte la próxima!'}
            </div>
            <motion.div
              animate={success
                ? { scale: [0.5, 1.1, 1], rotate: [0, 5, 0] }
                : { opacity: [1, 0.3, 0.6], scale: [1, 0.9, 0.95] }}
              transition={{ duration: 0.8 }}
              className="mx-auto mb-4 h-40 w-full">
              <img src={skin.imageUrl} alt={skin.name}
                className={`mx-auto h-full object-contain ${success ? 'drop-shadow-[0_0_30px_oklch(0.75_0.2_150/0.8)]' : 'grayscale'}`} />
            </motion.div>
            <div className="mb-1 font-display text-lg uppercase">{skin.weapon}</div>
            <div className="mb-1 text-sm text-muted-foreground">{skin.name}</div>
            {success && (
              <div className="mb-4 font-display text-xl font-bold" style={{ color: 'var(--cyan)' }}>
                ${skin.priceUsd.toFixed(2)}
              </div>
            )}
            <div className="mt-6 flex flex-col gap-2">
              {success ? (
                <>
                  <button onClick={onSave} className="rounded-lg py-3 font-semibold transition hover:opacity-90"
                    style={{ background: 'var(--gradient-cyan)', color: 'var(--primary-foreground)' }}>
                    Enviar al inventario
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={onSell} className="rounded-lg border py-2 text-sm hover:bg-secondary transition"
                      style={{ borderColor: 'var(--border)' }}>Vender</button>
                    <button onClick={onRetry} className="rounded-lg border py-2 text-sm hover:bg-secondary transition"
                      style={{ borderColor: 'var(--border)' }}>Mejorar otra vez</button>
                  </div>
                </>
              ) : (
                <button onClick={onRetry} className="rounded-lg py-3 font-semibold transition hover:opacity-90"
                  style={{ background: 'var(--gradient-cyan)', color: 'var(--primary-foreground)' }}>
                  Intentar de nuevo
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}