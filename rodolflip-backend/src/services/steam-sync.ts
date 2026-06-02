import type { Core } from '@strapi/strapi';

const SKIN_ITEM_GROUPS = [
  'rifle',
  'pistol',
  'smg',
  'shotgun',
  'machinegun',
  'sniper rifle',
  'sniper-rifle',
] as const;

const KNIFE_ITEM_GROUPS = ['knife'] as const;
const GLOVE_ITEM_GROUPS = ['gloves'] as const;
const STICKER_ITEM_GROUPS = ['sticker'] as const;
const AGENT_ITEM_GROUPS = ['agent'] as const;
const CASE_ITEM_GROUPS = ['container'] as const;
const CHARM_ITEM_GROUPS = ['charm'] as const;
const PATCH_ITEM_GROUPS = ['patch'] as const;
const GRAFFITI_ITEM_GROUPS = ['graffiti'] as const;
const MUSIC_KIT_ITEM_GROUPS = ['music kit', 'music-kit', 'musickit'] as const;

const ALLOWED_ITEM_GROUPS = new Set<string>([
  ...SKIN_ITEM_GROUPS,
  ...KNIFE_ITEM_GROUPS,
  ...GLOVE_ITEM_GROUPS,
  ...STICKER_ITEM_GROUPS,
  ...AGENT_ITEM_GROUPS,
  ...CASE_ITEM_GROUPS,
  ...CHARM_ITEM_GROUPS,
  ...PATCH_ITEM_GROUPS,
  ...GRAFFITI_ITEM_GROUPS,
  ...MUSIC_KIT_ITEM_GROUPS,
]);

const MIN_PRICE_USD = 0;
const SOURCE = 'steamwebapi';
const SKIN_UID = 'api::skin.skin';

interface SteamWebApiItem {
  markethashname?: string;
  marketname?: string;
  itemimage?: string;
  pricereal?: number | null;
  pricelatest?: number | null;
  pricemix?: number | null;
  pricelatestsell?: number | null;
  rarity?: string | null;
  itemgroup?: string | null;
  itemtype?: string | null;
  priceupdatedat?: string | null;
}

export interface SteamSyncResult {
  startedAt: string;
  completedAt: string;
  durationMs: number;
  fetched: number;
  eligible: number;
  created: number;
  updated: number;
  skipped: number;
  errors: number;
}

function normalizeItemGroup(itemGroup?: string | null): string {
  return (itemGroup ?? '').trim().toLowerCase();
}

function isAllowedItemGroup(itemGroup?: string | null): boolean {
  return ALLOWED_ITEM_GROUPS.has(normalizeItemGroup(itemGroup));
}

function resolvePriceUsd(item: SteamWebApiItem): number | null {
  const candidates = [
    item.pricereal,
    item.pricelatest,
    item.pricemix,
    item.pricelatestsell,
  ];

  for (const candidate of candidates) {
    const price = Number(candidate);
    if (!Number.isNaN(price) && price >= 0) {
      return price;
    }
  }

  return null;
}

function isWithinPriceRange(priceUsd: number): boolean {
  return priceUsd >= MIN_PRICE_USD;
}

function resolveWeaponType(item: SteamWebApiItem): string {
  const itemGroup = normalizeItemGroup(item.itemgroup);

  if (GLOVE_ITEM_GROUPS.includes(itemGroup as (typeof GLOVE_ITEM_GROUPS)[number])) {
    return 'gloves';
  }

  if (STICKER_ITEM_GROUPS.includes(itemGroup as (typeof STICKER_ITEM_GROUPS)[number])) {
    return 'sticker';
  }

  if (AGENT_ITEM_GROUPS.includes(itemGroup as (typeof AGENT_ITEM_GROUPS)[number])) {
    return 'agent';
  }

  if (CASE_ITEM_GROUPS.includes(itemGroup as (typeof CASE_ITEM_GROUPS)[number])) {
    return 'case';
  }

  if (CHARM_ITEM_GROUPS.includes(itemGroup as (typeof CHARM_ITEM_GROUPS)[number])) {
    return 'charm';
  }

  if (PATCH_ITEM_GROUPS.includes(itemGroup as (typeof PATCH_ITEM_GROUPS)[number])) {
    return 'patch';
  }

  if (GRAFFITI_ITEM_GROUPS.includes(itemGroup as (typeof GRAFFITI_ITEM_GROUPS)[number])) {
    return 'graffiti';
  }

  if (
    MUSIC_KIT_ITEM_GROUPS.includes(itemGroup as (typeof MUSIC_KIT_ITEM_GROUPS)[number])
  ) {
    return 'music_kit';
  }

  if (item.itemtype) {
    return item.itemtype;
  }

  return itemGroup || 'unknown';
}

function parseLastPriceUpdate(priceUpdatedAt?: unknown): string {
  if (
    priceUpdatedAt === null ||
    priceUpdatedAt === undefined ||
    priceUpdatedAt === ''
  ) {
    return new Date().toISOString();
  }

  if (typeof priceUpdatedAt === 'number') {
    const date =
      priceUpdatedAt > 1000000000000
        ? new Date(priceUpdatedAt)
        : new Date(priceUpdatedAt * 1000);

    return Number.isNaN(date.getTime())
      ? new Date().toISOString()
      : date.toISOString();
  }

  const value = String(priceUpdatedAt).trim();

  const normalized = value.includes('T')
    ? value
    : `${value.replace(' ', 'T')}Z`;

  const parsed = new Date(normalized);

  return Number.isNaN(parsed.getTime())
    ? new Date().toISOString()
    : parsed.toISOString();
}

function normalizeApiKey(rawKey: string | undefined): string | undefined {
  if (!rawKey) {
    return undefined;
  }

  return rawKey.trim().replace(/^["']|["']$/g, '');
}

function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}

function buildSteamItemsUrl(baseUrl: string): string {
  const url = new URL('/steam/api/items', normalizeBaseUrl(baseUrl));
  url.searchParams.set('game', 'cs2');
  url.searchParams.set('format', 'json');
  url.searchParams.set(
    'select',
    [
      'markethashname',
      'marketname',
      'itemimage',
      'pricereal',
      'pricelatest',
      'pricemix',
      'pricelatestsell',
      'rarity',
      'itemgroup',
      'itemtype',
      'priceupdatedat',
    ].join(',')
  );

  return url.toString();
}

async function fetchSteamItems(baseUrl: string, apiKey: string): Promise<SteamWebApiItem[]> {
  const response = await fetch(buildSteamItemsUrl(baseUrl), {
    headers: {
      'X-API-Key': apiKey,
    },
  });

  if (!response.ok) {
    let detail = response.statusText;

    try {
      const errorBody = (await response.json()) as { message?: string };
      if (errorBody.message) {
        detail = errorBody.message;
      }
    } catch {
      // Response body is not JSON — keep statusText.
    }

    throw new Error(`SteamWebAPI request failed with status ${response.status}: ${detail}`);
  }

  const payload = (await response.json()) as SteamWebApiItem[] | { data?: SteamWebApiItem[] };

  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload.data)) {
    return payload.data;
  }

  throw new Error('SteamWebAPI returned an unexpected response format');
}

async function loadExistingSkinsByMarketHashName(
  strapi: Core.Strapi
): Promise<Map<string, string>> {
  const existingByMarketHashName = new Map<string, string>();
  let page = 1;
  const pageSize = 500;

  while (true) {
    const batch = await strapi.documents(SKIN_UID).findMany({
      fields: ['marketHashName'],
      pagination: {
        page,
        pageSize,
      },
    });

    if (!batch.length) {
      break;
    }

    for (const skin of batch) {
      if (skin.marketHashName) {
        existingByMarketHashName.set(skin.marketHashName, skin.documentId);
      }
    }

    if (batch.length < pageSize) {
      break;
    }

    page += 1;
  }

  return existingByMarketHashName;
}

function mapItemToSkinData(item: SteamWebApiItem, priceUsd: number) {
  const marketHashName = item.markethashname?.trim();

  return {
    name: item.marketname?.trim() || marketHashName,
    marketHashName,
    imageUrl: item.itemimage ?? null,
    priceUsd,
    rarity: item.rarity ?? null,
    weaponType: resolveWeaponType(item),
    active: true,
    source: SOURCE,
    lastPriceUpdate: parseLastPriceUpdate(item.priceupdatedat),
  };
}

export async function syncSteamItems(strapi: Core.Strapi): Promise<SteamSyncResult> {
  const startedAt = new Date();
  const result: SteamSyncResult = {
    startedAt: startedAt.toISOString(),
    completedAt: startedAt.toISOString(),
    durationMs: 0,
    fetched: 0,
    eligible: 0,
    created: 0,
    updated: 0,
    skipped: 0,
    errors: 0,
  };

  const apiKey = normalizeApiKey(process.env.STEAMWEBAPI_KEY);
  const baseUrl = normalizeBaseUrl(process.env.STEAMWEBAPI_URL || 'https://www.steamwebapi.com');

  if (!apiKey) {
    throw new Error('STEAMWEBAPI_KEY is not configured');
  }

  strapi.log.info('[steam-sync] Starting Counter-Strike item synchronization');

  const items = await fetchSteamItems(baseUrl, apiKey);
  result.fetched = items.length;

  const existingByMarketHashName = await loadExistingSkinsByMarketHashName(strapi);

  for (const item of items) {
    const marketHashName = item.markethashname?.trim();

    if (!marketHashName) {
      result.skipped += 1;
      continue;
    }

    if (!isAllowedItemGroup(item.itemgroup)) {
      result.skipped += 1;
      continue;
    }

    const priceUsd = resolvePriceUsd(item) ?? 0;

    if (!isWithinPriceRange(priceUsd)) {
      result.skipped += 1;
      continue;
    }

    result.eligible += 1;

    const skinData = mapItemToSkinData(item, priceUsd);
    const existingDocumentId = existingByMarketHashName.get(marketHashName);

    try {
      if (existingDocumentId) {
        await strapi.documents(SKIN_UID).update({
          documentId: existingDocumentId,
          data: skinData,
        });
        result.updated += 1;
      } else {
        const created = await strapi.documents(SKIN_UID).create({
          data: skinData,
        });
        existingByMarketHashName.set(marketHashName, created.documentId);
        result.created += 1;
      }
    } catch (error) {
      result.errors += 1;
      strapi.log.error(
        `[steam-sync] Failed to save "${marketHashName}": ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  const completedAt = new Date();
  result.completedAt = completedAt.toISOString();
  result.durationMs = completedAt.getTime() - startedAt.getTime();

  strapi.log.info(
    `[steam-sync] Completed in ${result.durationMs}ms — fetched=${result.fetched}, eligible=${result.eligible}, created=${result.created}, updated=${result.updated}, skipped=${result.skipped}, errors=${result.errors}`
  );

  return result;
}
