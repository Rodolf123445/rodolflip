import type { CSSProperties, ReactNode } from 'react';
import { useShakeDenied } from '@/hooks/useShakeDenied';

/** Wrapper that plays `.shake-denied` when `shakeNonce` increments. */
export function ShakeWrap({
  shakeNonce,
  children,
  className,
  style,
  onPointerDownCapture,
}: {
  shakeNonce?: number;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  onPointerDownCapture?: (e: React.PointerEvent<HTMLDivElement>) => void;
}) {
  const ref = useShakeDenied(shakeNonce);

  return (
    <div
      ref={ref}
      className={className}
      style={style}
      onPointerDownCapture={onPointerDownCapture}
    >
      {children}
    </div>
  );
}
