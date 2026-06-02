import type { Core } from '@strapi/strapi';

function parseSessionId(ctx: { request: { body?: { sessionId?: unknown } } }) {
  const sessionId = String(ctx.request.body?.sessionId ?? '').trim();
  if (!sessionId || sessionId.length > 128) return null;
  return sessionId;
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async getStats(ctx: any) {
    const siteStatService = strapi.service('api::site-stat.site-stat');
    ctx.body = await siteStatService.getPublicStats();
  },

  async presence(ctx: any) {
    const sessionId = parseSessionId(ctx);
    if (!sessionId) {
      ctx.status = 400;
      ctx.body = { error: 'sessionId inválido' };
      return;
    }
    const siteStatService = strapi.service('api::site-stat.site-stat');
    siteStatService.touchPresence(sessionId);
    ctx.body = { ok: true };
  },

  async leave(ctx: any) {
    const sessionId = parseSessionId(ctx);
    if (!sessionId) {
      ctx.status = 400;
      ctx.body = { error: 'sessionId inválido' };
      return;
    }
    const siteStatService = strapi.service('api::site-stat.site-stat');
    siteStatService.leavePresence(sessionId);
    ctx.body = { ok: true };
  },

  async recordUpgrade(ctx: any) {
    const siteStatService = strapi.service('api::site-stat.site-stat');
    const totalUpgrades = await siteStatService.incrementTotalUpgrades();
    const stats = await siteStatService.getPublicStats();
    ctx.body = { totalUpgrades: stats.totalUpgrades };
  },
});
