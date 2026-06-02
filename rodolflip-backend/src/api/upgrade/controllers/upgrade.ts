import type { Core } from '@strapi/strapi';



export default ({ strapi }: { strapi: Core.Strapi }) => ({

  async perform(ctx: any) {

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

    const inventoryItemIdRaw = body.inventoryItemId;

    const inventoryItemId =

      inventoryItemIdRaw != null && inventoryItemIdRaw !== ''

        ? Number(inventoryItemIdRaw)

        : null;



    const upgradeService = strapi.service('api::upgrade.upgrade');

    const result = await upgradeService.performUpgrade(user, {

      inventoryItemId: Number.isFinite(inventoryItemId) ? inventoryItemId : null,

      balanceAdded: Number(body.balanceAdded ?? 0),

      targetSkinId: String(body.targetSkinId ?? ''),

      testForceLose: Boolean(body.testForceLose),

      clientSeed: body.clientSeed != null ? String(body.clientSeed) : undefined,

    });



    if (!result.ok) {

      ctx.status = result.status;

      ctx.body = { error: result.error };

      return;

    }



    ctx.body = { data: result.data };

  },



  async previewChance(ctx: any) {

    const authService = strapi.service('api::auth.auth');

    const user = await authService.requireAuthenticatedUser(ctx);

    if (!user) {

      ctx.status = 401;

      ctx.body = { error: 'No autenticado' };

      return;

    }



    const query = ctx.query ?? {};

    const inventoryItemId = query.inventoryItemId ? Number(query.inventoryItemId) : null;

    const balanceAdded = Math.max(0, Number(query.balanceAdded ?? 0));

    const targetSkinId = String(query.targetSkinId ?? '').trim();



    if (!targetSkinId) {

      ctx.body = { data: { chance: 0, chanceFinal: 0 } };

      return;

    }



    const userId = Number(user.id);



    if (inventoryItemId == null || !Number.isFinite(inventoryItemId)) {

      ctx.body = {

        data: {

          chance: 0,

          chanceFinal: 0,

          fromSkinValue: 0,

          balanceAdded: 0,

          fromValue: 0,

          targetPrice: 0,

          chanceBase: 0,

          siteMarginPercent: 0,

        },

      };

      return;

    }



    const sourceRow = await strapi.db.query('api::user-inventory.user-inventory').findOne({

      where: { id: inventoryItemId, userId },

    });

    if (!sourceRow) {

      ctx.status = 400;

      ctx.body = { error: 'Skin de origen inválido' };

      return;

    }

    const sourceStatus = (sourceRow as Record<string, unknown>).status;

    if (sourceStatus != null && sourceStatus !== '' && sourceStatus !== 'active') {

      ctx.status = 400;

      ctx.body = { error: 'El skin de origen ya no está disponible' };

      return;

    }



    const fromSkinValue = Number((sourceRow as Record<string, unknown>).skinPriceUsd ?? 0);

    const targetDoc = await strapi.documents('api::skin.skin').findOne({

      documentId: targetSkinId,

    });

    if (!targetDoc) {

      ctx.body = { data: { chance: 0, chanceFinal: 0 } };

      return;

    }



    const targetPrice = Number((targetDoc as Record<string, unknown>).priceUsd ?? 0);

    const userBalance = Number(user.balance ?? 0);

    const upgradeService = strapi.service('api::upgrade.upgrade');

    const breakdown = await upgradeService.previewChance(

      fromSkinValue,

      upgradeService.clampBalanceAdded(

        balanceAdded,

        fromSkinValue,

        targetPrice,

        userBalance,

      ),

      targetPrice,

    );

    ctx.body = {

      data: {

        ...breakdown,

        chance: breakdown.chanceFinal,

      },

    };

  },

});

