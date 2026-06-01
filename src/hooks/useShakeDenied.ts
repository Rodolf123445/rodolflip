import { useEffect, useRef, type Ref } from 'react';

const SHAKE_MS = 300;

/** Applies the reusable `.shake-denied` class when `nonce` increments. */
export function useShakeDenied<T extends HTMLElement = HTMLElement>(nonce?: number): Ref<T> {
  const ref = useRef<T>(null);

  useEffect(() => {
    if (nonce == null || nonce === 0) return;
    const el = ref.current;
    if (!el) return;
    el.classList.remove('shake-denied');
    void el.offsetWidth;
    el.classList.add('shake-denied');
    const timer = window.setTimeout(() => el.classList.remove('shake-denied'), SHAKE_MS);
    return () => window.clearTimeout(timer);
  }, [nonce]);

  return ref;
}
