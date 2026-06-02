import type { Core } from '@strapi/strapi';

import type { SiteConfigData } from '../../site-config/services/site-config';
import type { SiteStatSettings } from '../../site-stat/services/site-stat';
import type { CreateLiveDropInput } from '../../live-drop/services/live-drop';
import {
  canManageStaffRoles,
  isPrivilegedRole,
  type UserRole,
} from '../../../utils/roles';

const INVENTORY_UID = 'api::user-inventory.user-inventory';

export type InventoryItemRow = {
  id: number;
  userId: number;
  skinId: string;
  skinName: string;
  skinWeapon: string;
  skinImageUrl: string;
  skinPriceUsd: number;
  skinRarity: string;
  skinMarketHashName: string;
  acquiredAt: string;
};

function serializeInventory(row: Record<string, unknown>): InventoryItemRow {
  return {
    id: Number(row.id),
    userId: Number(row.userId),
    skinId: String(row.skinId ?? ''),
    skinName: String(row.skinName ?? ''),
    skinWeapon: String(row.skinWeapon ?? ''),
    skinImageUrl: String(row.skinImageUrl ?? ''),
    skinPriceUsd: Number(row.skinPriceUsd ?? 0),
    skinRarity: String(row.skinRarity ?? 'common'),
    skinMarketHashName: String(row.skinMarketHashName ?? ''),
    acquiredAt: String(row.acquiredAt ?? row.createdAt ?? new Date().toISOString()),
  };
}

function parseSkinInput(body: Record<string, unknown> | undefined) {
  const skinId = String(body?.skinId ?? '').trim();
  const skinName = String(body?.skinName ?? '').trim();
  const skinWeapon = String(body?.skinWeapon ?? '').trim();
  const skinImageUrl = String(body?.skinImageUrl ?? '').trim();
  const skinPriceUsd = Number(body?.skinPriceUsd ?? 0);
  const skinRarity = String(body?.skinRarity ?? 'common').trim();
  const skinMarketHashName = String(body?.skinMarketHashName ?? '').trim();

  if (!skinId || !skinName || !skinWeapon || !skinImageUrl || !Number.isFinite(skinPriceUsd)) {
    return null;
  }

  return {
    skinId,
    skinName,
    skinWeapon,
    skinImageUrl,
    skinPriceUsd,
    skinRarity: skinRarity || 'common',
    skinMarketHashName,
  };
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async getSiteStatsAdmin() {
    const siteStatService = strapi.service('api::site-stat.site-stat');
    const settings = await siteStatService.getSettings();
    const publicStats = await siteStatService.getPublicStats();
    return {
      ...settings,
      displayedOnlineUsers: publicStats.onlineUsers,
      displayedTotalUpgrades: publicStats.totalUpgrades,
      realOnlineUsers: siteStatService.getOnlineUsers(),
    };
  },

  async updateSiteStats(patch: Partial<SiteStatSettings>) {
    const siteStatService = strapi.service('api::site-stat.site-stat');
    return siteStatService.updateSettings(patch);
  },

  async getSiteConfig() {
    return strapi.service('api::site-config.site-config').getFull();
  },

  async updateSiteConfig(data: Partial<SiteConfigData>) {
    return strapi.service('api::site-config.site-config').update(data);
  },

  async listLiveDrops(limit?: number) {
    return strapi.service('api::live-drop.live-drop').listAll(limit);
  },

  async createLiveDropManual(body: Record<string, unknown>) {
    const username = String(body.username ?? '').trim();
    const avatar = String(body.avatar ?? '').trim();
    const multiplier = Number(body.multiplier ?? 1);
    const skin = parseSkinInput(body);
    const isFeatured = Boolean(body.isFeatured);

    if (!username || !skin || !Number.isFinite(multiplier) || multiplier < 1) {
      return null;
    }

    const input: CreateLiveDropInput = {
      username,
      avatar,
      ...skin,
      multiplier: Math.floor(multiplier),
      isFeatured,
    };

    return strapi.service('api::live-drop.live-drop').createDrop(input);
  },

  async updateLiveDrop(id: number, body: Record<string, unknown>) {
    const patch: Partial<CreateLiveDropInput & { isFeatured?: boolean }> = {};
    if (body.username !== undefined) patch.username = String(body.username);
    if (body.avatar !== undefined) patch.avatar = String(body.avatar);
    if (body.multiplier !== undefined) patch.multiplier = Math.floor(Number(body.multiplier));
    if (body.isFeatured !== undefined) patch.isFeatured = Boolean(body.isFeatured);

    const skinFields = parseSkinInput(body);
    if (skinFields) Object.assign(patch, skinFields);

    return strapi.service('api::live-drop.live-drop').updateDrop(id, patch);
  },

  async deleteLiveDrop(id: number) {
    return strapi.service('api::live-drop.live-drop').deleteDrop(id);
  },

  async setLiveDropFeatured(id: number, isFeatured: boolean) {
    return strapi.service('api::live-drop.live-drop').updateDrop(id, { isFeatured });
  },

  async getUserInventory(userId: number) {
    const rows = await strapi.db.query(INVENTORY_UID).findMany({
      where: { userId },
      orderBy: { acquiredAt: 'desc' },
    });
    return rows.map((row) => serializeInventory(row as Record<string, unknown>));
  },

  async giveSkin(userId: number, body: Record<string, unknown>) {
    const user = await strapi.db.query('api::user.user').findOne({ where: { id: userId } });
    if (!user) return null;

    const skin = parseSkinInput(body);
    if (!skin) return null;

    const row = await strapi.db.query(INVENTORY_UID).create({
      data: {
        userId,
        ...skin,
        status: 'active',
        itemType: 'skin',
        acquiredAt: new Date().toISOString(),
      },
    });
    return serializeInventory(row as Record<string, unknown>);
  },

  async removeSkin(userId: number, inventoryId: number) {
    const row = await strapi.db.query(INVENTORY_UID).findOne({
      where: { id: inventoryId, userId },
    });
    if (!row) return false;
    await strapi.db.query(INVENTORY_UID).delete({ where: { id: inventoryId } });
    return true;
  },

  async setUserBalance(userId: number, balance: number) {
    const authService = strapi.service('api::auth.auth');
    return authService.setUserBalance(userId, balance);
  },

  canActorChangeRole(actorRole: unknown, targetRole: UserRole) {
    if (!isPrivilegedRole(targetRole)) return true;
    return canManageStaffRoles(actorRole);
  },
});
