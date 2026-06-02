export default {
  register() {},

  async bootstrap({ strapi }: { strapi: import('@strapi/strapi').Core.Strapi }) {
    // Steam sync disabled on startup.
    // Import should run separately, not when admin panel starts.
    await strapi.service('api::site-stat.site-stat').init();
    await strapi.service('api::site-config.site-config').init();

    const { logStaffRolesGuide } = await import('./bootstrap/staff-roles');
    await logStaffRolesGuide(strapi);
  },
};