import { useEffect, useRef, useState } from 'react';
import { fetchSiteStats, type SiteStats } from '@/lib/site-stats';

const EMPTY_STATS: SiteStats = { onlineUsers: 0, totalUpgrades: 0, upgradeMarginPercent: 5 };

export function useSiteStats(pollMs = 8_000) {
  const [stats, setStats] = useState<SiteStats>(EMPTY_STATS);
  const lastValid = useRef<SiteStats>(EMPTY_STATS);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await fetchSiteStats();
        if (cancelled) return;
        lastValid.current = data;
        setStats(data);
      } catch {
        if (!cancelled) setStats(lastValid.current);
      }
    };

    load();
    const id = setInterval(load, pollMs);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [pollMs]);

  return stats;
}
