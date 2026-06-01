import type { Rarity, Skin } from '@/lib/types';

const STRAPI_URL = (import.meta.env.VITE_API_URL || 'http://localhost:1337').replace(/\/$/, '');
const SKINS_ENDPOINT = `${STRAPI_URL}/api/skins`;

const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'covert'];

/** 5 columnas × 2 filas visibles por panel (inventario, tienda, mejorar). */
export const UPGRADE_PAGE_SIZE = 10;
/** Precio máximo de skin objetivo en upgrade. */
export const UPGRADE_MAX_TARGET_PRICE_USD = 2000;
/** Misma cantidad por página que el panel Mejorar (altura visual alineada). */
export const SHOP_PAGE_SIZE = UPGRADE_PAGE_SIZE;
export type SkinsPageResult = {
  skins: Skin[];
  page: number;
  pageCount: number;
  total: number;
};

export type ShopSkinsParams = {
  page: number;
  search?: string;
  priceTarget?: number;
  sort?: 'asc' | 'desc';
};

export type UpgradeSkinsParams = {
  page: number;
  /** Valor del skin de origen (sin balance agregado). */
  fromSkinValue: number;
  balanceAdded?: number;
  search?: string;
  priceTarget?: number;
  sort?: 'asc' | 'desc';
};

/** valorEntrada = precio origen + balance agregado */
export function getUpgradeEntryValue(fromSkinValue: number, balanceAdded = 0): number {
  const skinVal = Math.max(0, fromSkinValue);
  const balance = Math.max(0, balanceAdded);
  return Math.round((skinVal + balance) * 100) / 100;
}

/** Objetivo válido: precio del objetivo mayor que el skin de origen (sin contar saldo agregado). */
export function isValidUpgradeTargetPrice(targetPriceUsd: number, fromSkinValue: number): boolean {
  return fromSkinValue > 0 && targetPriceUsd > fromSkinValue;
}

function toAbsoluteUrl(url?: string | null) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${STRAPI_URL}${url.startsWith('/') ? url : `/${url}`}`;
}

function pickRarityFromPrice(priceUsd: number): Rarity {
  if (priceUsd >= 2000) return 'covert';
  if (priceUsd >= 700) return 'legendary';
  if (priceUsd >= 250) return 'epic';
  if (priceUsd >= 80) return 'rare';
  if (priceUsd >= 20) return 'uncommon';
  return 'common';
}

function parseWeaponAndName(rawName: string) {
  const parts = rawName.split('|').map((part) => part.trim());
  if (parts.length >= 2) {
    return { weapon: parts[0], name: parts.slice(1).join(' | ') };
  }
  return { weapon: 'CS2', name: rawName };
}

function mapStrapiSkin(item: Record<string, unknown>): Skin | null {
  const payload = (item?.attributes as Record<string, unknown> | undefined) ?? item;
  if (!payload) return null;

  const id = String(
    item.documentId ?? item.id ?? payload.documentId ?? payload.id ?? '',
  ).trim();
  const rawName = String(payload.name ?? payload.marketHashName ?? '').trim();
  const weaponType = String(payload.weaponType ?? '').trim();
  const priceUsd = Number(payload.priceUsd ?? payload.price ?? 0);
  const imageUrl =
    toAbsoluteUrl(payload.imageUrl as string | undefined) ||
    toAbsoluteUrl((payload.image as { url?: string } | undefined)?.url) ||
    toAbsoluteUrl(
      (payload.image as { data?: { attributes?: { url?: string } } } | undefined)?.data
        ?.attributes?.url,
    ) ||
    '';

  if (!id || !rawName || !Number.isFinite(priceUsd) || priceUsd <= 0 || !imageUrl) {
    return null;
  }

  const parsed = parseWeaponAndName(rawName);
  const weapon = weaponType || parsed.weapon;
  const name = payload.name ? String(payload.name).trim() : parsed.name;
  const rarityValue = String(payload.rarity ?? '');
  const rarity = RARITIES.includes(rarityValue as Rarity)
    ? (rarityValue as Rarity)
    : pickRarityFromPrice(priceUsd);

  return {
    id,
    name,
    weapon,
    price: priceUsd,
    priceUsd,
    image: imageUrl,
    imageUrl,
    rarity,
    marketHashName: rawName,
  };
}

function appendSearchFilters(query: URLSearchParams, search: string) {
  const q = search.trim();
  if (!q) return;
  query.set('filters[$or][0][name][$containsi]', q);
  query.set('filters[$or][1][weaponType][$containsi]', q);
  query.set('filters[$or][2][marketHashName][$containsi]', q);
}

function appendPriceRange(
  query: URLSearchParams,
  min?: number,
  max?: number,
  around?: number,
) {
  if (around != null && around > 0) {
    const spread = Math.max(around * 0.15, 1);
    query.set('filters[priceUsd][$gte]', String(Math.max(0.01, around - spread)));
    query.set('filters[priceUsd][$lte]', String(around + spread));
    return;
  }
  if (min != null && min > 0) {
    query.set('filters[priceUsd][$gte]', String(min));
  }
  if (max != null && max > 0) {
    query.set('filters[priceUsd][$lte]', String(max));
  }
}

async function fetchSkinsRaw(query: URLSearchParams): Promise<SkinsPageResult> {
  const response = await fetch(`${SKINS_ENDPOINT}?${query.toString()}`);
  if (!response.ok) {
    throw new Error(`Error cargando skins de Strapi (${response.status})`);
  }

  const data = await response.json();
  const pageItems = Array.isArray(data?.data) ? data.data : [];
  const skins = pageItems
    .map((item: Record<string, unknown>) => mapStrapiSkin(item))
    .filter(Boolean) as Skin[];

  const meta = data?.meta?.pagination;
  const page = Number(meta?.page) || 1;
  const pageCount = Math.max(1, Number(meta?.pageCount) || 1);
  const total = Number(meta?.total) || skins.length;

  return { skins, page, pageCount, total };
}

/** Tienda: una página desde Strapi con filtros de búsqueda y precio. */
export async function fetchShopSkins(params: ShopSkinsParams): Promise<SkinsPageResult> {
  const query = new URLSearchParams({
    'pagination[page]': String(params.page),
    'pagination[pageSize]': String(SHOP_PAGE_SIZE),
    'sort[0]': `priceUsd:${params.sort ?? 'asc'}`,
    'filters[active][$eq]': 'true',
  });

  appendSearchFilters(query, params.search ?? '');
  const pt = params.priceTarget;
  if (pt != null && pt > 0) {
    appendPriceRange(query, undefined, undefined, pt);
  }

  return fetchSkinsRaw(query);
}

/** Precio sugerido por el multiplicador (valorEntrada × mult; solo orientación). */
export function getUpgradeSuggestionPrice(entryValue: number, multiplier: number): number {
  if (entryValue <= 0 || multiplier <= 0) return 0;
  return Math.round(entryValue * multiplier * 100) / 100;
}

/** Objetivos de upgrade: precio mínimo y filtros en Strapi. */
export async function fetchUpgradeTargets(params: UpgradeSkinsParams): Promise<SkinsPageResult> {
  const query = new URLSearchParams({
    'pagination[page]': String(params.page),
    'pagination[pageSize]': String(UPGRADE_PAGE_SIZE),
    'sort[0]': `priceUsd:${params.sort ?? 'desc'}`,
    'filters[active][$eq]': 'true',
  });

  appendSearchFilters(query, params.search ?? '');

  const minTargetPrice = Math.max(0, params.fromSkinValue);
  const pt = params.priceTarget;
  if (pt != null && pt > 0) {
    const spread = Math.max(pt * 0.15, 1);
    const gte = minTargetPrice > 0
      ? Math.max(minTargetPrice + 0.01, pt - spread)
      : Math.max(0.01, pt - spread);
    query.set('filters[priceUsd][$gte]', String(gte));
    query.set('filters[priceUsd][$lte]', String(Math.min(UPGRADE_MAX_TARGET_PRICE_USD, pt + spread)));
  } else if (minTargetPrice > 0) {
    query.set('filters[priceUsd][$gt]', String(minTargetPrice));
    query.set('filters[priceUsd][$lte]', String(UPGRADE_MAX_TARGET_PRICE_USD));
  } else {
    query.set('filters[priceUsd][$lte]', String(UPGRADE_MAX_TARGET_PRICE_USD));
  }

  return fetchSkinsRaw(query);
}

/** Skin sugerida cerca del multiplicador (solo si aún no hay objetivo elegido). */
export async function fetchSuggestedUpgradeTarget(
  fromSkinValue: number,
  multiplier: number,
): Promise<Skin | null> {
  if (fromSkinValue <= 0) return null;

  const target = fromSkinValue * multiplier;
  const minPrice = Math.max(fromSkinValue + 0.01, target * 0.85);
  const maxPrice = Math.min(UPGRADE_MAX_TARGET_PRICE_USD, target * 1.2);

  const query = new URLSearchParams({
    'pagination[page]': '1',
    'pagination[pageSize]': '1',
    'sort[0]': 'priceUsd:asc',
    'filters[active][$eq]': 'true',
    'filters[priceUsd][$gte]': String(minPrice),
    'filters[priceUsd][$lte]': String(maxPrice),
  });

  const result = await fetchSkinsRaw(query);
  if (result.skins.length > 0) return result.skins[0];

  const fallback = new URLSearchParams({
    'pagination[page]': '1',
    'pagination[pageSize]': '1',
    'sort[0]': 'priceUsd:asc',
    'filters[active][$eq]': 'true',
    'filters[priceUsd][$gte]': String(minPrice),
  });
  const fb = await fetchSkinsRaw(fallback);
  return fb.skins[0] ?? null;
}

/** Muestra aleatoria para perfiles públicos (sin cargar todo el catálogo). */
export async function fetchRandomSkinsSample(count: number): Promise<Skin[]> {
  const meta = await fetchSkinsRaw(
    new URLSearchParams({
      'pagination[page]': '1',
      'pagination[pageSize]': '1',
      'filters[active][$eq]': 'true',
    }),
  );
  const randomPage = 1 + Math.floor(Math.random() * meta.pageCount);
  const page = await fetchSkinsRaw(
    new URLSearchParams({
      'pagination[page]': String(randomPage),
      'pagination[pageSize]': String(Math.min(count, 50)),
      'filters[active][$eq]': 'true',
    }),
  );
  return page.skins;
}

/** Auto-compra tras depósito: skins asequibles desde Strapi. */
export async function fetchAffordableSkins(budget: number, limit = 50): Promise<Skin[]> {
  const meta = await fetchSkinsRaw(
    new URLSearchParams({
      'pagination[page]': '1',
      'pagination[pageSize]': '1',
      'filters[active][$eq]': 'true',
      'filters[priceUsd][$lte]': String(budget),
    }),
  );
  const randomPage = Math.max(1, 1 + Math.floor(Math.random() * meta.pageCount));
  const page = await fetchSkinsRaw(
    new URLSearchParams({
      'pagination[page]': String(randomPage),
      'pagination[pageSize]': String(limit),
      'sort[0]': 'priceUsd:desc',
      'filters[active][$eq]': 'true',
      'filters[priceUsd][$lte]': String(budget),
    }),
  );
  return page.skins;
}
