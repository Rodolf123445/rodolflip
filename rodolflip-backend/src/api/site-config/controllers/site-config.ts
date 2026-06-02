export default ({ strapi }: { strapi: import('@strapi/strapi').Core.Strapi }) => ({
  async getPublic(ctx: { body?: unknown }) {
    const siteConfigService = strapi.service('api::site-config.site-config');
    ctx.body = await siteConfigService.getPublic();
  },
});
