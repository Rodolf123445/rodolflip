import type { InventoryItem, Rarity, Skin, UpgradeRecord } from '@/lib/types';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:1337').replace(/\/$/, '');

const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'covert'];

function parseRarity(value: string): Rarity {
  return RARITIES.includes(value as Rarity) ? (value as Rarity) : 'common';
}

export type ApiInventoryRow = {
  id: number;
  skinId: string;
  skinName: string;
  skinWeapon: string;
  skinImageUrl: string;
  skinPriceUsd: number;
  skinRarity: string;
  skinMarketHashName: string;
  acquiredAt: string;
};

export function mapApiInventoryRow(row: ApiInventoryRow): InventoryItem {
  const priceUsd = Number(row.skinPriceUsd ?? 0);
  return {
    id: String(row.id),
    skinId: String(row.skinId),
    name: String(row.skinName),
    weapon: String(row.skinWeapon),
    price: priceUsd,
    priceUsd,
    image: String(row.skinImageUrl),
    imageUrl: String(row.skinImageUrl),
    rarity: parseRarity(String(row.skinRarity ?? 'common')),
    marketHashName: String(row.skinMarketHashName ?? ''),
    acquiredAt: String(row.acquiredAt ?? new Date().toISOString()),
  };
}

export function mapApiSkinSnapshot(
  snap: { id: string; name: string; weapon: string; priceUsd: number; imageUrl: string; rarity: string },
): Skin {
  const priceUsd = Number(snap.priceUsd ?? 0);
  return {
    id: String(snap.id),
    name: String(snap.name),
    weapon: String(snap.weapon),
    price: priceUsd,
    priceUsd,
    image: String(snap.imageUrl),
    imageUrl: String(snap.imageUrl),
    rarity: parseRarity(String(snap.rarity ?? 'common')),
    marketHashName: '',
  };
}

export async function fetchMyInventory(): Promise<InventoryItem[]> {
  const response = await fetch(`${API_BASE}/api/inventory/me`, {
    credentials: 'include',
  });
  if (response.status === 401) return [];
  if (!response.ok) {
    throw new Error('No se pudo cargar el inventario');
  }
  const payload = await response.json();
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  return rows.map((row: ApiInventoryRow) => mapApiInventoryRow(row));
}

export async function buyShopSkin(catalogSkinId: string): Promise<{
  balance: number;
  item: InventoryItem;
  inventory: InventoryItem[];
}> {
  const response = await fetch(`${API_BASE}/api/users/me/inventory/buy`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ skinId: catalogSkinId }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.error || 'No se pudo comprar el skin');
  }
  const rows = Array.isArray(payload?.data?.inventory) ? payload.data.inventory : [];
  const itemRow = payload?.data?.item as ApiInventoryRow | undefined;
  return {
    balance: Number(payload?.data?.balance ?? 0),
    item: itemRow ? mapApiInventoryRow(itemRow) : mapApiInventoryRow(rows[0]),
    inventory: rows.map((row: ApiInventoryRow) => mapApiInventoryRow(row)),
  };
}

export async function sellInventoryItem(inventoryItemId: string): Promise<{
  balance: number;
  inventory: InventoryItem[];
}> {
  const response = await fetch(`${API_BASE}/api/inventory/sell`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ inventoryItemId }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.error || 'No se pudo vender el skin');
  }
  const rows = Array.isArray(payload?.data?.inventory) ? payload.data.inventory : [];
  return {
    balance: Number(payload?.data?.balance ?? 0),
    inventory: rows.map((row: ApiInventoryRow) => mapApiInventoryRow(row)),
  };
}

export async function fetchMyUpgradeHistory(): Promise<UpgradeRecord[]> {
  const response = await fetch(`${API_BASE}/api/users/me/upgrades`, {
    credentials: 'include',
  });
  if (response.status === 401) return [];
  if (!response.ok) {
    throw new Error('No se pudo cargar el historial');
  }
  const payload = await response.json();
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  return rows.map((row: Record<string, unknown>) => {
    const toSnap = row.to as Record<string, unknown>;
    const fromSnap = row.from as Record<string, unknown> | null;
    const to = mapApiSkinSnapshot({
      id: String(toSnap.id ?? ''),
      name: String(toSnap.name ?? ''),
      weapon: String(toSnap.weapon ?? ''),
      priceUsd: Number(toSnap.priceUsd ?? 0),
      imageUrl: String(toSnap.imageUrl ?? ''),
      rarity: String(toSnap.rarity ?? 'common'),
    });
    const from = fromSnap
      ? mapApiSkinSnapshot({
          id: String(fromSnap.id ?? ''),
          name: String(fromSnap.name ?? ''),
          weapon: String(fromSnap.weapon ?? ''),
          priceUsd: Number(fromSnap.priceUsd ?? 0),
          imageUrl: String(fromSnap.imageUrl ?? ''),
          rarity: String(fromSnap.rarity ?? 'common'),
        })
      : {
          id: 'balance',
          name: 'Saldo',
          weapon: 'Balance',
          price: Number(row.fromValue ?? 0),
          priceUsd: Number(row.fromValue ?? 0),
          image: '',
          imageUrl: '',
          rarity: 'common' as Rarity,
          marketHashName: '',
        };
    return {
      id: String(row.id ?? ''),
      from,
      to,
      chance: Number(row.chance ?? 0),
      success: Boolean(row.success),
      date: String(row.date ?? new Date().toISOString()),
    };
  });
}
