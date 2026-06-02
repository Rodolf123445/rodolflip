import type { Core } from '@strapi/strapi';

const SITE_CONFIG_UID = 'api::site-config.site-config';

export type SiteConfigData = {
  siteName: string;
  logoUrl: string;
  steamLoginEnabled: boolean;
  paymentMethods: unknown[];
  generalSettings: Record<string, unknown>;
};

const DEFAULT_CONFIG: SiteConfigData = {
  siteName: 'Rodolflip',
  logoUrl: '',
  steamLoginEnabled: true,
  paymentMethods: [],
  generalSettings: {},
};

function serialize(row: Record<string, unknown> | null): SiteConfigData {
  if (!row) return { ...DEFAULT_CONFIG };
  return {
    siteName: String(row.siteName ?? DEFAULT_CONFIG.siteName),
    logoUrl: String(row.logoUrl ?? ''),
    steamLoginEnabled: row.steamLoginEnabled !== false,
    paymentMethods: Array.isArray(row.paymentMethods) ? row.paymentMethods : [],
    generalSettings:
      row.generalSettings && typeof row.generalSettings === 'object'
        ? (row.generalSettings as Record<string, unknown>)
        : {},
  };
}

async function ensureRow(strapi: Core.Strapi) {
  const existing = await strapi.db.query(SITE_CONFIG_UID).findOne();
  if (existing) return existing;
  return strapi.db.query(SITE_CONFIG_UID).create({ data: DEFAULT_CONFIG });
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async init() {
    await ensureRow(strapi);
  },

  async getPublic() {
    const row = await ensureRow(strapi);
    const data = serialize(row as Record<string, unknown>);
    return {
      siteName: data.siteName,
      logoUrl: data.logoUrl,
      steamLoginEnabled: data.steamLoginEnabled,
    };
  },

  async getFull() {
    const row = await ensureRow(strapi);
    return serialize(row as Record<string, unknown>);
  },

  async update(data: Partial<SiteConfigData>) {
    const row = await ensureRow(strapi);
    const updated = await strapi.db.query(SITE_CONFIG_UID).update({
      where: { id: row.id },
      data: {
        ...(data.siteName !== undefined ? { siteName: data.siteName } : {}),
        ...(data.logoUrl !== undefined ? { logoUrl: data.logoUrl } : {}),
        ...(data.steamLoginEnabled !== undefined ? { steamLoginEnabled: data.steamLoginEnabled } : {}),
        ...(data.paymentMethods !== undefined ? { paymentMethods: data.paymentMethods } : {}),
        ...(data.generalSettings !== undefined ? { generalSettings: data.generalSettings } : {}),
      },
    });
    return serialize(updated as Record<string, unknown>);
  },
});
