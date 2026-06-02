import type { Core } from '@strapi/strapi';

import { syncSteamItems } from '../src/services/steam-sync';

export default {
  steamWebApiSync: {
    task: async ({ strapi }: { strapi: Core.Strapi }) => {
      try {
        await syncSteamItems(strapi);
      } catch (error) {
        strapi.log.error(
          `[steam-sync] Cron job failed: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    },
    options: {
      rule: '0 */6 * * *',
    },
  },
};
