import type { Core } from '@strapi/strapi';

function parseLimit(raw: unknown) {
  const limit = Number(raw);
  if (!Number.isFinite(limit)) return 8;
  return Math.min(Math.max(Math.floor(limit), 1), 20);
}

function parseSkinPayload(body: Record<string, unknown> | undefined) {
  const skin = body?.skin;
  if (!skin || typeof skin !== 'object') return null;

  const payload = skin as Record<string, unknown>;
  const skinId = String(payload.id ?? '').trim();
  const skinName = String(payload.name ?? '').trim();
  const skinWeapon = String(payload.weapon ?? '').trim();
  const skinImageUrl = String(payload.imageUrl ?? payload.image ?? '').trim();
  const skinPriceUsd = Number(payload.priceUsd ?? payload.price ?? 0);
  const skinRarity = String(payload.rarity ?? 'common').trim();
  const skinMarketHashName = String(payload.marketHashName ?? '').trim();
  const multiplier = Number(body?.multiplier ?? 1);

  if (!skinId || !skinName || !skinWeapon || !skinImageUrl || !Number.isFinite(skinPriceUsd) || skinPriceUsd <= 0) {
    return null;
  }
  if (!Number.isFinite(multiplier) || multiplier < 1) {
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
    multiplier: Math.floor(multiplier),
  };
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async list(ctx: any) {
    const liveDropService = strapi.service('api::live-drop.live-drop');
    const limit = parseLimit(ctx.query?.limit);
    const drops = await liveDropService.listRecent(limit);
    ctx.body = { data: drops };
  },

  async record(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const user = await authService.requireAuthenticatedUser(ctx);
    if (!user) {
      ctx.status = 401;
      ctx.body = { error: 'No autenticado' };
      return;
    }
    if (user.isBanned) {
      ctx.status = 403;
      ctx.body = { error: 'Cuenta suspendida' };
      return;
    }
    if (user.isPageUser) {
      ctx.status = 403;
      ctx.body = { error: 'Las cuentas de prueba no generan live drops' };
      return;
    }

    const parsed = parseSkinPayload(ctx.request.body as Record<string, unknown> | undefined);
    if (!parsed) {
      ctx.status = 400;
      ctx.body = { error: 'Datos de skin inválidos' };
      return;
    }

    const liveDropService = strapi.service('api::live-drop.live-drop');
    const drop = await liveDropService.createDrop({
      username: String(user.username ?? ''),
      avatar: String(user.avatar ?? ''),
      ...parsed,
    });
    ctx.body = { data: drop };
  },
});
