import type { LiveDrop, Rarity, Skin } from '@/lib/types';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:1337').replace(/\/$/, '');

const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'covert'];

function parseRarity(value: string): Rarity {
  return RARITIES.includes(value as Rarity) ? (value as Rarity) : 'common';
}

function mapApiDrop(row: Record<string, unknown>): LiveDrop {
  const priceUsd = Number(row.skinPriceUsd ?? 0);
  const skin: Skin = {
    id: String(row.skinId ?? ''),
    name: String(row.skinName ?? ''),
    weapon: String(row.skinWeapon ?? ''),
    price: priceUsd,
    priceUsd,
    image: String(row.skinImageUrl ?? ''),
    imageUrl: String(row.skinImageUrl ?? ''),
    rarity: parseRarity(String(row.skinRarity ?? 'common')),
    marketHashName: String(row.skinMarketHashName ?? ''),
  };

  return {
    id: String(row.id ?? ''),
    user: {
      name: String(row.username ?? ''),
      avatar: String(row.avatar ?? ''),
    },
    skin,
    multiplier: Number(row.multiplier ?? 1),
    timestamp: new Date(String(row.createdAt ?? Date.now())).getTime(),
  };
}

export async function fetchLiveDrops(limit = 8): Promise<LiveDrop[]> {
  const response = await fetch(`${API_BASE}/api/live-drops?limit=${limit}`);
  if (!response.ok) {
    throw new Error('No se pudieron cargar los live drops');
  }
  const payload = await response.json();
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  return rows.map((row: Record<string, unknown>) => mapApiDrop(row));
}

export async function recordLiveDrop(skin: Skin, multiplier: number): Promise<void> {
  const response = await fetch(`${API_BASE}/api/live-drops`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ skin, multiplier }),
  });
  if (!response.ok) {
    throw new Error('No se pudo registrar el live drop');
  }
}
