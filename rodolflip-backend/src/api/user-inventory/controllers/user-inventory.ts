import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async myInventory(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const user = await authService.requireAuthenticatedUser(ctx);
    if (!user) {
      ctx.status = 401;
      ctx.body = { error: 'Inicia sesión con Steam para usar esta función' };
      return;
    }

    const inventoryService = strapi.service('api::user-inventory.user-inventory');
    const items = await inventoryService.listForUser(Number(user.id));
    ctx.body = { data: items };
  },

  async buy(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const user = await authService.requireAuthenticatedUser(ctx);
    if (!user) {
      ctx.status = 401;
      ctx.body = { error: 'Inicia sesión con Steam para usar esta función' };
      return;
    }
    if (user.isBanned) {
      ctx.status = 403;
      ctx.body = { error: 'Tu cuenta está suspendida' };
      return;
    }

    const body = (ctx.request.body ?? {}) as Record<string, unknown>;
    const catalogSkinId = String(body.skinId ?? body.catalogSkinId ?? body.itemId ?? '').trim();

    const inventoryService = strapi.service('api::user-inventory.user-inventory');
    const result = await inventoryService.buyCatalogSkin(Number(user.id), catalogSkinId);
    if (!result.ok) {
      ctx.status = result.status;
      ctx.body = { error: result.error };
      return;
    }

    ctx.body = {
      data: {
        balance: result.balance,
        item: result.item,
        inventory: result.inventory,
      },
    };
  },

  async sell(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const user = await authService.requireAuthenticatedUser(ctx);
    if (!user) {
      ctx.status = 401;
      ctx.body = { error: 'Inicia sesión con Steam para usar esta función' };
      return;
    }
    if (user.isBanned) {
      ctx.status = 403;
      ctx.body = { error: 'Tu cuenta está suspendida' };
      return;
    }

    const body = (ctx.request.body ?? {}) as Record<string, unknown>;
    const inventoryId = Number(
      ctx.params.id ?? body.inventoryItemId ?? body.inventoryId ?? body.id,
    );
    if (!Number.isFinite(inventoryId)) {
      ctx.status = 400;
      ctx.body = { error: 'ID de inventario inválido' };
      return;
    }

    const inventoryService = strapi.service('api::user-inventory.user-inventory');
    const result = await inventoryService.sellItem(Number(user.id), inventoryId);
    if (!result.ok) {
      ctx.status = result.status;
      ctx.body = { error: result.error };
      return;
    }

    const items = await inventoryService.listForUser(Number(user.id));
    ctx.body = { data: { balance: result.balance, inventory: items } };
  },

  async myUpgrades(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const user = await authService.requireAuthenticatedUser(ctx);
    if (!user) {
      ctx.status = 401;
      ctx.body = { error: 'No autenticado' };
      return;
    }

    const limit = Number(ctx.query?.limit ?? 50);
    const inventoryService = strapi.service('api::user-inventory.user-inventory');
    const history = await inventoryService.listUpgradeHistory(Number(user.id), limit);
    ctx.body = { data: history };
  },
});
