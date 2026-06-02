import type { Core } from '@strapi/strapi';
import { compileStrapi, createStrapi } from '@strapi/core';

import { syncSteamItems } from '../services/steam-sync';

async function main(): Promise<number> {
  let app: Core.Strapi | null = null;

  try {
    const appContext = await compileStrapi();
    app = (await createStrapi(appContext).load()) as Core.Strapi;

    const result = await syncSteamItems(app);

    // syncSteamItems already logs start/completion, but we also emit the raw result
    // so it's easy to parse in CI or terminal output.
    const json = JSON.stringify(result, null, 2);
    console.log(json);
    app.log.info(`[steam-sync] Manual sync result: ${json}`);

    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.stack ?? error.message : String(error);
    console.error('[steam-sync] Manual sync failed:', message);
    if (app) {
      app.log.error(`[steam-sync] Manual sync failed: ${message}`);
    }

    return 1;
  } finally {
    try {
      await app?.destroy();
    } catch (error) {
      // If Strapi fails to destroy, still exit; we don't want to hang indefinitely.
      console.error('[steam-sync] Failed to destroy Strapi instance:', error);
    }
  }
}

main().then((code) => process.exit(code));

