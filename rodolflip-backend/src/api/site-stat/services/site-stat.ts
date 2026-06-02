import type { Core } from '@strapi/strapi';

const SITE_STAT_UID = 'api::site-stat.site-stat';
const PRESENCE_TTL_MS = 25_000;

type PresenceStore = Map<string, number>;

type SiteStatRow = {
  id: number;
  totalUpgrades?: number;
  manualOnlineUsers?: number;
  manualTotalUpgrades?: number;
  useRealOnline?: boolean;
  useManualOnline?: boolean;
  useRealUpgrades?: boolean;
  useManualUpgrades?: boolean;
  upgradeMarginPercent?: number;
};

export type SiteStatSettings = {
  totalUpgrades: number;
  manualOnlineUsers: number;
  manualTotalUpgrades: number;
  useRealOnline: boolean;
  useManualOnline: boolean;
  useRealUpgrades: boolean;
  useManualUpgrades: boolean;
  upgradeMarginPercent: number;
};

const presenceByInstance = new WeakMap<import('@strapi/strapi').Core.Strapi, PresenceStore>();

function getPresenceStore(strapi: import('@strapi/strapi').Core.Strapi): PresenceStore {
  let store = presenceByInstance.get(strapi);
  if (!store) {
    store = new Map();
    presenceByInstance.set(strapi, store);
  }
  return store;
}

function prunePresence(store: PresenceStore, now = Date.now()) {
  for (const [sessionId, lastSeen] of store) {
    if (now - lastSeen > PRESENCE_TTL_MS) {
      store.delete(sessionId);
    }
  }
}

function countOnline(store: PresenceStore, now = Date.now()) {
  prunePresence(store, now);
  return store.size;
}

async function ensureSiteStatRow(strapi: import('@strapi/strapi').Core.Strapi): Promise<SiteStatRow> {
  const existing = await strapi.db.query(SITE_STAT_UID).findOne();
  if (existing) return existing as SiteStatRow;
  return strapi.db.query(SITE_STAT_UID).create({
    data: {
      totalUpgrades: 0,
      manualOnlineUsers: 0,
      manualTotalUpgrades: 0,
      useRealOnline: true,
      useManualOnline: false,
      useRealUpgrades: true,
      useManualUpgrades: false,
      upgradeMarginPercent: 5,
    },
  }) as Promise<SiteStatRow>;
}

function serializeSettings(row: SiteStatRow): SiteStatSettings {
  const margin = Number(row.upgradeMarginPercent ?? 5);
  return {
    totalUpgrades: Number(row.totalUpgrades ?? 0),
    manualOnlineUsers: Number(row.manualOnlineUsers ?? 0),
    manualTotalUpgrades: Number(row.manualTotalUpgrades ?? 0),
    useRealOnline: row.useRealOnline !== false,
    useManualOnline: Boolean(row.useManualOnline),
    useRealUpgrades: row.useRealUpgrades !== false,
    useManualUpgrades: Boolean(row.useManualUpgrades),
    upgradeMarginPercent: Number.isFinite(margin) && margin >= 0 ? margin : 5,
  };
}

function computeDisplayedOnline(settings: SiteStatSettings, realOnline: number) {
  let value = 0;
  if (settings.useRealOnline) value += realOnline;
  if (settings.useManualOnline) {
    value = settings.useRealOnline ? value + settings.manualOnlineUsers : settings.manualOnlineUsers;
  }
  return value;
}

function computeDisplayedUpgrades(settings: SiteStatSettings) {
  let value = 0;
  if (settings.useRealUpgrades) value += settings.totalUpgrades;
  if (settings.useManualUpgrades) {
    value = settings.useRealUpgrades
      ? value + settings.manualTotalUpgrades
      : settings.manualTotalUpgrades;
  }
  return value;
}

export default ({ strapi }: { strapi: import('@strapi/strapi').Core.Strapi }) => ({
  async init() {
    await ensureSiteStatRow(strapi);
  },

  async getSettings(): Promise<SiteStatSettings> {
    const row = await ensureSiteStatRow(strapi);
    return serializeSettings(row);
  },

  async getPublicStats() {
    const settings = await this.getSettings();
    const realOnline = this.getOnlineUsers();
    return {
      onlineUsers: computeDisplayedOnline(settings, realOnline),
      totalUpgrades: computeDisplayedUpgrades(settings),
      upgradeMarginPercent: settings.upgradeMarginPercent,
    };
  },

  async updateSettings(patch: Partial<SiteStatSettings>) {
    const row = await ensureSiteStatRow(strapi);
    const updated = await strapi.db.query(SITE_STAT_UID).update({
      where: { id: row.id },
      data: {
        ...(patch.totalUpgrades !== undefined ? { totalUpgrades: patch.totalUpgrades } : {}),
        ...(patch.manualOnlineUsers !== undefined ? { manualOnlineUsers: patch.manualOnlineUsers } : {}),
        ...(patch.manualTotalUpgrades !== undefined
          ? { manualTotalUpgrades: patch.manualTotalUpgrades }
          : {}),
        ...(patch.useRealOnline !== undefined ? { useRealOnline: patch.useRealOnline } : {}),
        ...(patch.useManualOnline !== undefined ? { useManualOnline: patch.useManualOnline } : {}),
        ...(patch.useRealUpgrades !== undefined ? { useRealUpgrades: patch.useRealUpgrades } : {}),
        ...(patch.useManualUpgrades !== undefined ? { useManualUpgrades: patch.useManualUpgrades } : {}),
        ...(patch.upgradeMarginPercent !== undefined
          ? { upgradeMarginPercent: patch.upgradeMarginPercent }
          : {}),
      },
    });
    return serializeSettings(updated as SiteStatRow);
  },

  async getTotalUpgrades() {
    const settings = await this.getSettings();
    return settings.totalUpgrades;
  },

  async incrementTotalUpgrades() {
    const settings = await this.getSettings();
    if (!settings.useRealUpgrades) {
      return computeDisplayedUpgrades(settings);
    }
    const row = await ensureSiteStatRow(strapi);
    const next = Number(row.totalUpgrades ?? 0) + 1;
    const updated = await strapi.db.query(SITE_STAT_UID).update({
      where: { id: row.id },
      data: { totalUpgrades: next },
    });
    const nextSettings = serializeSettings(updated as SiteStatRow);
    return computeDisplayedUpgrades(nextSettings);
  },

  touchPresence(sessionId: string) {
    const store = getPresenceStore(strapi);
    store.set(sessionId, Date.now());
    prunePresence(store);
    return countOnline(store);
  },

  leavePresence(sessionId: string) {
    const store = getPresenceStore(strapi);
    store.delete(sessionId);
    return countOnline(store);
  },

  getOnlineUsers() {
    const store = getPresenceStore(strapi);
    return countOnline(store);
  },
});
