import { useEffect } from 'react';
import { sendPresenceHeartbeat, sendPresenceLeave } from '@/lib/site-stats';

const HEARTBEAT_MS = 10_000;

/** Mantiene la sesión del visitante en el contador de usuarios en línea. */
export function SitePresence() {
  useEffect(() => {
    let active = true;

    const heartbeat = async () => {
      if (!active) return;
      try {
        await sendPresenceHeartbeat();
      } catch {
        /* el header seguirá mostrando el último valor válido */
      }
    };

    void heartbeat();
    const id = setInterval(() => void heartbeat(), HEARTBEAT_MS);

    const onLeave = () => sendPresenceLeave();
    window.addEventListener('pagehide', onLeave);

    return () => {
      active = false;
      clearInterval(id);
      window.removeEventListener('pagehide', onLeave);
      sendPresenceLeave();
    };
  }, []);

  return null;
}
