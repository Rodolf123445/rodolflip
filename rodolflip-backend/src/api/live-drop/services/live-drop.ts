import type { Core } from '@strapi/strapi';

const LIVE_DROP_UID = 'api::live-drop.live-drop';

export type LiveDropRow = {
  id: number;
  username: string;
  avatar: string;
  skinId: string;
  skinName: string;
  skinWeapon: string;
  skinImageUrl: string;
  skinPriceUsd: number;
  skinRarity: string;
  skinMarketHashName: string;
  multiplier: number;
  isFeatured: boolean;
  createdAt: string;
};

export type CreateLiveDropInput = {
  username: string;
  avatar: string;
  skinId: string;
  skinName: string;
  skinWeapon: string;
  skinImageUrl: string;
  skinPriceUsd: number;
  skinRarity: string;
  skinMarketHashName: string;
  multiplier: number;
  isFeatured?: boolean;
};

function serializeRow(row: Record<string, unknown>): LiveDropRow {
  return {
    id: Number(row.id),
    username: String(row.username ?? ''),
    avatar: String(row.avatar ?? ''),
    skinId: String(row.skinId ?? ''),
    skinName: String(row.skinName ?? ''),
    skinWeapon: String(row.skinWeapon ?? ''),
    skinImageUrl: String(row.skinImageUrl ?? ''),
    skinPriceUsd: Number(row.skinPriceUsd ?? 0),
    skinRarity: String(row.skinRarity ?? 'common'),
    skinMarketHashName: String(row.skinMarketHashName ?? ''),
    multiplier: Number(row.multiplier ?? 1),
    isFeatured: Boolean(row.isFeatured),
    createdAt: String(row.createdAt ?? new Date().toISOString()),
  };
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async listRecent(limit = 8): Promise<LiveDropRow[]> {
    const capped = Math.min(Math.max(Number(limit) || 8, 1), 20);
    const fetchLimit = Math.min(capped * 3, 60);
    const rows = await strapi.db.query(LIVE_DROP_UID).findMany({
      orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
      limit: fetchLimit,
    });
    const serialized = rows.map((row) => serializeRow(row as Record<string, unknown>));
    return serialized.slice(0, capped);
  },

  async listAll(limit = 100): Promise<LiveDropRow[]> {
    const capped = Math.min(Math.max(Number(limit) || 100, 1), 200);
    const rows = await strapi.db.query(LIVE_DROP_UID).findMany({
      orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
      limit: capped,
    });
    return rows.map((row) => serializeRow(row as Record<string, unknown>));
  },

  async findById(id: number): Promise<LiveDropRow | null> {
    const row = await strapi.db.query(LIVE_DROP_UID).findOne({ where: { id } });
    if (!row) return null;
    return serializeRow(row as Record<string, unknown>);
  },

  async updateDrop(id: number, data: Partial<CreateLiveDropInput & { isFeatured?: boolean }>) {
    const row = await strapi.db.query(LIVE_DROP_UID).update({
      where: { id },
      data: {
        ...(data.username !== undefined ? { username: data.username } : {}),
        ...(data.avatar !== undefined ? { avatar: data.avatar } : {}),
        ...(data.skinId !== undefined ? { skinId: data.skinId } : {}),
        ...(data.skinName !== undefined ? { skinName: data.skinName } : {}),
        ...(data.skinWeapon !== undefined ? { skinWeapon: data.skinWeapon } : {}),
        ...(data.skinImageUrl !== undefined ? { skinImageUrl: data.skinImageUrl } : {}),
        ...(data.skinPriceUsd !== undefined ? { skinPriceUsd: data.skinPriceUsd } : {}),
        ...(data.skinRarity !== undefined ? { skinRarity: data.skinRarity } : {}),
        ...(data.skinMarketHashName !== undefined ? { skinMarketHashName: data.skinMarketHashName } : {}),
        ...(data.multiplier !== undefined ? { multiplier: data.multiplier } : {}),
        ...(data.isFeatured !== undefined ? { isFeatured: data.isFeatured } : {}),
      },
    });
    if (!row) return null;
    return serializeRow(row as Record<string, unknown>);
  },

  async deleteDrop(id: number) {
    const row = await strapi.db.query(LIVE_DROP_UID).findOne({ where: { id } });
    if (!row) return false;
    await strapi.db.query(LIVE_DROP_UID).delete({ where: { id } });
    return true;
  },

  async createDrop(input: CreateLiveDropInput): Promise<LiveDropRow> {
    const row = await strapi.db.query(LIVE_DROP_UID).create({
      data: {
        username: input.username,
        avatar: input.avatar,
        skinId: input.skinId,
        skinName: input.skinName,
        skinWeapon: input.skinWeapon,
        skinImageUrl: input.skinImageUrl,
        skinPriceUsd: input.skinPriceUsd,
        skinRarity: input.skinRarity,
        skinMarketHashName: input.skinMarketHashName,
        multiplier: input.multiplier,
        isFeatured: Boolean(input.isFeatured),
      },
    });
    return serializeRow(row as Record<string, unknown>);
  },
});
