const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:1337').replace(/\/$/, '');

export type SiteStats = {
  onlineUsers: number;
  totalUpgrades: number;
  upgradeMarginPercent: number;
};

const PRESENCE_SESSION_KEY = 'rodolflip_presence_session';

export function getPresenceSessionId(): string {
  let id = sessionStorage.getItem(PRESENCE_SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(PRESENCE_SESSION_KEY, id);
  }
  return id;
}

export async function fetchSiteStats(): Promise<SiteStats> {
  const response = await fetch(`${API_BASE}/api/site-stats`);
  if (!response.ok) {
    throw new Error('No se pudieron cargar las estadísticas del sitio');
  }
  const payload = await response.json();
  return {
    onlineUsers: Number(payload?.onlineUsers ?? 0),
    totalUpgrades: Number(payload?.totalUpgrades ?? 0),
    upgradeMarginPercent: Number(payload?.upgradeMarginPercent ?? 5),
  };
}

export async function sendPresenceHeartbeat(): Promise<void> {
  await fetch(`${API_BASE}/api/site-stats/presence`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId: getPresenceSessionId() }),
  });
}

export function sendPresenceLeave(): void {
  const sessionId = sessionStorage.getItem(PRESENCE_SESSION_KEY);
  if (!sessionId) return;
  const body = JSON.stringify({ sessionId });
  const url = `${API_BASE}/api/site-stats/presence/leave`;
  if (navigator.sendBeacon) {
    navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }));
    return;
  }
  void fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  });
}

export async function recordSiteUpgrade(): Promise<void> {
  const response = await fetch(`${API_BASE}/api/site-stats/upgrade`, { method: 'POST' });
  if (!response.ok) {
    throw new Error('No se pudo registrar la mejora global');
  }
}
