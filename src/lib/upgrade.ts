import type { InventoryItem, Skin } from '@/lib/types';

import { mapApiInventoryRow, type ApiInventoryRow } from '@/lib/inventory';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:1337').replace(/\/$/, '');

export type UpgradeChanceBreakdown = {
  fromSkinValue: number;
  balanceAdded: number;
  fromValue: number;
  targetPrice: number;
  chanceBase: number;
  siteMarginPercent: number;
  chanceFinal: number;
};

export type UpgradeTargetItem = {
  id: string;
  name: string;
  weapon: string;
  priceUsd: number;
  imageUrl: string;
  rarity: string;
  marketHashName: string;
};

export type UpgradeProvablyFair = {
  serverSeedHash: string;
  nonce: string;
  clientSeed: string | null;
};

export type PerformUpgradeParams = {
  inventoryItemId: string;
  balanceAdded: number;
  targetSkinId: string;
  testForceLose?: boolean;
  clientSeed?: string;
};

export type PerformUpgradeResult = {
  result: 'WIN' | 'LOSE';
  success: boolean;
  chance: number;
  chanceBase: number;
  siteMarginPercent: number;
  random: number;
  rollValue: number;
  targetItem: UpgradeTargetItem;
  provablyFair: UpgradeProvablyFair;
  fromSkinValue: number;
  balanceAdded: number;
  fromValue: number;
  targetPrice: number;
  balance: number;
  inventory: InventoryItem[];
  wonInventoryItem: InventoryItem | null;
};

function mapTargetItem(raw: Record<string, unknown> | null | undefined): UpgradeTargetItem {
  return {
    id: String(raw?.id ?? ''),
    name: String(raw?.name ?? ''),
    weapon: String(raw?.weapon ?? ''),
    priceUsd: Number(raw?.priceUsd ?? 0),
    imageUrl: String(raw?.imageUrl ?? ''),
    rarity: String(raw?.rarity ?? 'common'),
    marketHashName: String(raw?.marketHashName ?? ''),
  };
}

function mapProvablyFair(raw: Record<string, unknown> | null | undefined): UpgradeProvablyFair {
  return {
    serverSeedHash: String(raw?.serverSeedHash ?? ''),
    nonce: String(raw?.nonce ?? ''),
    clientSeed: raw?.clientSeed != null ? String(raw.clientSeed) : null,
  };
}

export async function performUpgrade(params: PerformUpgradeParams): Promise<PerformUpgradeResult> {
  const response = await fetch(`${API_BASE}/api/upgrade/perform`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      inventoryItemId: params.inventoryItemId,
      balanceAdded: params.balanceAdded,
      targetSkinId: params.targetSkinId,
      testForceLose: Boolean(params.testForceLose),
      clientSeed: params.clientSeed,
    }),
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload?.error || 'No se pudo realizar el upgrade');
  }

  const data = payload?.data ?? {};
  const inventoryRows = Array.isArray(data.inventory) ? data.inventory : [];
  const won = data.wonInventoryItem as ApiInventoryRow | null;
  const success = Boolean(data.success ?? data.result === 'WIN');
  const rollValue = Number(data.random ?? data.rollValue ?? 0);

  return {
    result: data.result === 'LOSE' ? 'LOSE' : success ? 'WIN' : 'LOSE',
    success,
    chance: Number(data.chance ?? 0),
    chanceBase: Number(data.chanceBase ?? 0),
    siteMarginPercent: Number(data.siteMarginPercent ?? 0),
    random: rollValue,
    rollValue,
    targetItem: mapTargetItem(data.targetItem as Record<string, unknown>),
    provablyFair: mapProvablyFair(data.provablyFair as Record<string, unknown>),
    fromSkinValue: Number(data.fromSkinValue ?? 0),
    balanceAdded: Number(data.balanceAdded ?? 0),
    fromValue: Number(data.fromValue ?? 0),
    targetPrice: Number(data.targetPrice ?? 0),
    balance: Number(data.balance ?? 0),
    inventory: inventoryRows.map((row: ApiInventoryRow) => mapApiInventoryRow(row)),
    wonInventoryItem: won ? mapApiInventoryRow(won) : null,
  };
}

/** Probabilidad máxima permitida (el saldo agregado se limita para no superarla). */
export const MAX_UPGRADE_CHANCE_PERCENT = 95;

function roundMoney(n: number) {
  return Math.round(n * 100) / 100;
}

/** Saldo máximo agregable sin superar {@link MAX_UPGRADE_CHANCE_PERCENT} ni el saldo del usuario. */
export function getMaxBalanceForUpgrade(
  fromSkinValue: number,
  targetPriceUsd: number,
  userBalance: number,
): number {
  if (fromSkinValue <= 0 || targetPriceUsd <= fromSkinValue || userBalance <= 0) return 0;
  const maxFromValue = (targetPriceUsd * MAX_UPGRADE_CHANCE_PERCENT) / 100;
  const maxByChance = Math.max(0, maxFromValue - fromSkinValue);
  return roundMoney(Math.min(userBalance, maxByChance));
}

export function clampBalanceAdded(
  balanceAdded: number,
  fromSkinValue: number,
  targetPriceUsd: number,
  userBalance: number,
): number {
  const max = getMaxBalanceForUpgrade(fromSkinValue, targetPriceUsd, userBalance);
  return roundMoney(Math.min(max, Math.max(0, balanceAdded)));
}

/** Precisión alta para % muy bajos (evita redondear a 0). */
function roundChancePercent(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 1_000_000) / 1_000_000;
}

/**
 * chanceBase = (valorEntrada / precioObjetivo) × 100
 * chanceFinal = max(chanceBase − houseEdge, 0)
 */
export function calculateChance(
  inputValue: number,
  targetPrice: number,
  houseEdge = 0,
): number {
  if (!inputValue || !targetPrice) return 0;
  if (targetPrice <= inputValue) return 0;

  const chanceBase = roundChancePercent((inputValue / targetPrice) * 100);
  return Math.max(roundChancePercent(chanceBase - houseEdge), 0);
}

/** Formato de % según magnitud (nunca oculta valores pequeños). */
export function formatChance(chance: number): string {
  if (!Number.isFinite(chance) || chance < 0) return '—';
  if (chance === 0) return '0%';
  if (chance >= 1) return `${chance.toFixed(2)}%`;
  if (chance >= 0.01) return `${chance.toFixed(3)}%`;
  return `${chance.toFixed(5)}%`;
}

/** @deprecated Usar {@link formatChance}. */
export const formatChancePercent = formatChance;

/** Vista previa local (misma fórmula que el backend). */
export function computeUpgradeChanceBreakdown(
  fromSkinValue: number,
  balanceAdded: number,
  targetPriceUsd: number,
  siteMarginPercent: number,
): UpgradeChanceBreakdown {
  const skinVal = roundMoney(Math.max(0, fromSkinValue));
  const balance = roundMoney(Math.max(0, balanceAdded));
  const fromValue = roundMoney(skinVal + balance);
  const targetPrice = roundMoney(targetPriceUsd);
  const margin = roundChancePercent(Math.max(0, siteMarginPercent));

  let chanceBase = 0;
  if (fromValue > 0 && targetPrice > fromValue) {
    chanceBase = roundChancePercent((fromValue / targetPrice) * 100);
  }

  const chanceFinal = Math.min(
    MAX_UPGRADE_CHANCE_PERCENT,
    calculateChance(fromValue, targetPrice, margin),
  );

  return {
    fromSkinValue: skinVal,
    balanceAdded: balance,
    fromValue,
    targetPrice,
    chanceBase,
    siteMarginPercent: margin,
    chanceFinal,
  };
}

/** Porcentaje mostrado en el dial (chance base = valorEntrada / precioObjetivo). */
export function getUpgradeDisplayChance(breakdown: UpgradeChanceBreakdown): number {
  return breakdown.chanceBase;
}

export async function fetchUpgradeChancePreview(params: {
  inventoryItemId: string;
  balanceAdded: number;
  targetSkinId: string;
}): Promise<UpgradeChanceBreakdown> {
  const query = new URLSearchParams({
    inventoryItemId: params.inventoryItemId,
    balanceAdded: String(params.balanceAdded),
    targetSkinId: params.targetSkinId,
  });
  const response = await fetch(`${API_BASE}/api/upgrade/chance?${query}`, {
    credentials: 'include',
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.error || 'No se pudo calcular la probabilidad');
  }
  const data = payload?.data ?? {};
  return {
    fromSkinValue: Number(data.fromSkinValue ?? 0),
    balanceAdded: Number(data.balanceAdded ?? 0),
    fromValue: Number(data.fromValue ?? 0),
    targetPrice: Number(data.targetPrice ?? 0),
    chanceBase: Number(data.chanceBase ?? 0),
    siteMarginPercent: Number(data.siteMarginPercent ?? 0),
    chanceFinal: Number(data.chanceFinal ?? data.chance ?? 0),
  };
}

export function inventoryRowToSkin(item: InventoryItem): Skin {
  return {
    id: item.skinId,
    name: item.name,
    weapon: item.weapon,
    price: item.priceUsd,
    priceUsd: item.priceUsd,
    image: item.imageUrl,
    imageUrl: item.imageUrl,
    rarity: item.rarity,
    marketHashName: item.marketHashName,
  };
}
