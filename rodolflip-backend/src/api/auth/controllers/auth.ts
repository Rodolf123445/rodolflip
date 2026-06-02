import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async steam(ctx: any) {
    const siteConfig = await strapi.service('api::site-config.site-config').getPublic();
    if (!siteConfig.steamLoginEnabled) {
      ctx.status = 403;
      ctx.body = { error: 'Inicio de sesión con Steam deshabilitado' };
      return;
    }
    const authService = strapi.service('api::auth.auth');
    const authUrl = await authService.steamRedirectUrl();
    ctx.redirect(authUrl);
  },

  async steamCallback(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const currentUrl = `${ctx.origin}${ctx.originalUrl}`;
    const { steamId } = await authService.verifySteamAssertion(currentUrl);
    await authService.createOrUpdateFromSteam(steamId);
    authService.issueAuthCookie(ctx, steamId);
    ctx.redirect(`${authService.getFrontendUrl()}/`);
  },

  async me(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    try {
      const user = await authService.getCurrentUser(ctx);
      if (!user) {
        ctx.status = 401;
        ctx.body = { authenticated: false };
        return;
      }
      ctx.body = { authenticated: true, user };
    } catch {
      ctx.status = 401;
      ctx.body = { authenticated: false };
    }
  },

  async logout(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    authService.clearAuthCookie(ctx);
    ctx.body = { ok: true };
  },

  async adminUsers(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const admin = await authService.requireAdminUser(ctx);
    if (!admin) {
      ctx.status = 403;
      ctx.body = { error: 'Acceso denegado' };
      return;
    }
    const users = await authService.listUsers();
    ctx.body = { data: users };
  },

  async adminAddBalance(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const admin = await authService.requireAdminUser(ctx);
    if (!admin) {
      ctx.status = 403;
      ctx.body = { error: 'Acceso denegado' };
      return;
    }
    const userId = Number(ctx.request.body?.userId);
    const amount = Number(ctx.request.body?.amount);
    if (!userId || !Number.isFinite(amount) || amount <= 0) {
      ctx.status = 400;
      ctx.body = { error: 'Datos inválidos' };
      return;
    }
    const updated = await authService.updateUserBalance(userId, amount);
    if (!updated) {
      ctx.status = 404;
      ctx.body = { error: 'Usuario no encontrado' };
      return;
    }
    ctx.body = { data: updated };
  },

  async adminRemoveBalance(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const admin = await authService.requireAdminUser(ctx);
    if (!admin) {
      ctx.status = 403;
      ctx.body = { error: 'Acceso denegado' };
      return;
    }
    const userId = Number(ctx.request.body?.userId);
    const amount = Number(ctx.request.body?.amount);
    if (!userId || !Number.isFinite(amount) || amount <= 0) {
      ctx.status = 400;
      ctx.body = { error: 'Datos inválidos' };
      return;
    }
    const updated = await authService.updateUserBalance(userId, -amount);
    if (!updated) {
      ctx.status = 404;
      ctx.body = { error: 'Usuario no encontrado' };
      return;
    }
    ctx.body = { data: updated };
  },

  async adminChangeRole(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const admin = await authService.requireAdminUser(ctx);
    if (!admin) {
      ctx.status = 403;
      ctx.body = { error: 'Acceso denegado' };
      return;
    }
    const userId = Number(ctx.request.body?.userId);
    const rawRole = String(ctx.request.body?.role || '');
    if (!userId || !['user', 'moderator', 'admin', 'super_admin'].includes(rawRole)) {
      ctx.status = 400;
      ctx.body = { error: 'Datos inválidos' };
      return;
    }
    const role = rawRole as 'user' | 'moderator' | 'admin' | 'super_admin';
    const updated = await authService.updateUserRole(userId, role);
    ctx.body = { data: updated };
  },

  async adminBan(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const admin = await authService.requireAdminUser(ctx);
    if (!admin) {
      ctx.status = 403;
      ctx.body = { error: 'Acceso denegado' };
      return;
    }
    const userId = Number(ctx.request.body?.userId);
    if (!userId) {
      ctx.status = 400;
      ctx.body = { error: 'Datos inválidos' };
      return;
    }
    const updated = await authService.setUserBanned(userId, true);
    ctx.body = { data: updated };
  },

  async adminUnban(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const admin = await authService.requireAdminUser(ctx);
    if (!admin) {
      ctx.status = 403;
      ctx.body = { error: 'Acceso denegado' };
      return;
    }
    const userId = Number(ctx.request.body?.userId);
    if (!userId) {
      ctx.status = 400;
      ctx.body = { error: 'Datos inválidos' };
      return;
    }
    const updated = await authService.setUserBanned(userId, false);
    ctx.body = { data: updated };
  },

  async adminSetPageUser(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const admin = await authService.requireAdminUser(ctx);
    if (!admin) {
      ctx.status = 403;
      ctx.body = { error: 'Acceso denegado' };
      return;
    }
    const userId = Number(ctx.request.body?.userId);
    const isPageUser = Boolean(ctx.request.body?.isPageUser);
    if (!userId) {
      ctx.status = 400;
      ctx.body = { error: 'Datos inválidos' };
      return;
    }
    const updated = await authService.setUserPageUser(userId, isPageUser);
    if (!updated) {
      ctx.status = 404;
      ctx.body = { error: 'Usuario no encontrado' };
      return;
    }
    ctx.body = { data: updated };
  },
});
