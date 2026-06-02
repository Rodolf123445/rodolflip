import type { Core } from '@strapi/strapi';

import type { UserRole } from '../../../utils/roles';
import { isPrivilegedRole } from '../../../utils/roles';

function deny(ctx: { status: number; body: unknown }, status = 403, message = 'Acceso denegado') {
  ctx.status = status;
  ctx.body = { error: message };
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async requireStaff(ctx: { cookies: { get: (name: string) => string | undefined } }) {
    const authService = strapi.service('api::auth.auth');
    return authService.requireStaffUser(ctx);
  },

  async requireSuperAdmin(ctx: { cookies: { get: (name: string) => string | undefined } }) {
    const authService = strapi.service('api::auth.auth');
    return authService.requireSuperAdminUser(ctx);
  },

  async users(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const authService = strapi.service('api::auth.auth');
    ctx.body = { data: await authService.listUsers() };
  },

  async setBalance(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const userId = Number(ctx.request.body?.userId);
    const balance = Number(ctx.request.body?.balance);
    if (!userId || !Number.isFinite(balance) || balance < 0) {
      return deny(ctx, 400, 'Datos inválidos');
    }
    const adminService = strapi.service('api::admin.admin');
    const updated = await adminService.setUserBalance(userId, balance);
    if (!updated) return deny(ctx, 404, 'Usuario no encontrado');
    ctx.body = { data: updated };
  },

  async addBalance(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const userId = Number(ctx.request.body?.userId);
    const amount = Number(ctx.request.body?.amount);
    if (!userId || !Number.isFinite(amount) || amount <= 0) {
      return deny(ctx, 400, 'Datos inválidos');
    }
    const authService = strapi.service('api::auth.auth');
    const updated = await authService.updateUserBalance(userId, amount);
    if (!updated) return deny(ctx, 404, 'Usuario no encontrado');
    ctx.body = { data: updated };
  },

  async removeBalance(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const userId = Number(ctx.request.body?.userId);
    const amount = Number(ctx.request.body?.amount);
    if (!userId || !Number.isFinite(amount) || amount <= 0) {
      return deny(ctx, 400, 'Datos inválidos');
    }
    const authService = strapi.service('api::auth.auth');
    const updated = await authService.updateUserBalance(userId, -amount);
    if (!updated) return deny(ctx, 404, 'Usuario no encontrado');
    ctx.body = { data: updated };
  },

  async changeRole(ctx: any) {
    const actor = await this.requireStaff(ctx);
    if (!actor) return deny(ctx);

    const userId = Number(ctx.request.body?.userId);
    const rawRole = String(ctx.request.body?.role || '') as UserRole;
    const allowed: UserRole[] = ['user', 'moderator', 'admin', 'super_admin'];
    if (!userId || !allowed.includes(rawRole)) {
      return deny(ctx, 400, 'Datos inválidos');
    }

    const adminService = strapi.service('api::admin.admin');
    if (!adminService.canActorChangeRole(actor.role, rawRole)) {
      return deny(ctx, 403, 'Solo Super Admin puede asignar roles Admin o Super Admin');
    }

    if (isPrivilegedRole(rawRole) && Number(actor.id) === userId) {
      return deny(ctx, 400, 'No puedes cambiar tu propio rol privilegiado');
    }

    const authService = strapi.service('api::auth.auth');
    const updated = await authService.updateUserRole(userId, rawRole);
    ctx.body = { data: updated };
  },

  async ban(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const userId = Number(ctx.request.body?.userId);
    if (!userId) return deny(ctx, 400, 'Datos inválidos');
    const updated = await strapi.service('api::auth.auth').setUserBanned(userId, true);
    ctx.body = { data: updated };
  },

  async unban(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const userId = Number(ctx.request.body?.userId);
    if (!userId) return deny(ctx, 400, 'Datos inválidos');
    const updated = await strapi.service('api::auth.auth').setUserBanned(userId, false);
    ctx.body = { data: updated };
  },

  async setPageUser(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const userId = Number(ctx.request.body?.userId);
    const isPageUser = Boolean(ctx.request.body?.isPageUser);
    if (!userId) return deny(ctx, 400, 'Datos inválidos');
    const updated = await strapi.service('api::auth.auth').setUserPageUser(userId, isPageUser);
    if (!updated) return deny(ctx, 404, 'Usuario no encontrado');
    ctx.body = { data: updated };
  },

  async userInventory(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const userId = Number(ctx.params.userId);
    if (!userId) return deny(ctx, 400, 'Datos inválidos');
    const items = await strapi.service('api::admin.admin').getUserInventory(userId);
    ctx.body = { data: items };
  },

  async giveSkin(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const userId = Number(ctx.params.userId);
    if (!userId) return deny(ctx, 400, 'Datos inválidos');
    const item = await strapi.service('api::admin.admin').giveSkin(userId, ctx.request.body);
    if (!item) return deny(ctx, 400, 'Datos de skin inválidos');
    ctx.body = { data: item };
  },

  async removeSkin(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const userId = Number(ctx.params.userId);
    const inventoryId = Number(ctx.params.inventoryId);
    if (!userId || !inventoryId) return deny(ctx, 400, 'Datos inválidos');
    const ok = await strapi.service('api::admin.admin').removeSkin(userId, inventoryId);
    if (!ok) return deny(ctx, 404, 'Ítem no encontrado');
    ctx.body = { ok: true };
  },

  async siteStats(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    ctx.body = { data: await strapi.service('api::admin.admin').getSiteStatsAdmin() };
  },

  async updateSiteStats(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const body = ctx.request.body || {};
    const patch: Record<string, unknown> = {};
    const fields = [
      'totalUpgrades',
      'manualOnlineUsers',
      'manualTotalUpgrades',
      'useRealOnline',
      'useManualOnline',
      'useRealUpgrades',
      'useManualUpgrades',
      'upgradeMarginPercent',
    ] as const;
    for (const key of fields) {
      if (body[key] !== undefined) patch[key] = body[key];
    }
    const updated = await strapi.service('api::admin.admin').updateSiteStats(patch);
    const data = await strapi.service('api::admin.admin').getSiteStatsAdmin();
    ctx.body = { data: { ...data, ...updated } };
  },

  async liveDrops(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const limit = Number(ctx.query?.limit);
    const data = await strapi.service('api::admin.admin').listLiveDrops(limit);
    ctx.body = { data };
  },

  async createLiveDrop(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const drop = await strapi.service('api::admin.admin').createLiveDropManual(ctx.request.body);
    if (!drop) return deny(ctx, 400, 'Datos inválidos');
    ctx.body = { data: drop };
  },

  async updateLiveDrop(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const id = Number(ctx.params.id);
    if (!id) return deny(ctx, 400, 'Datos inválidos');
    const drop = await strapi.service('api::admin.admin').updateLiveDrop(id, ctx.request.body);
    if (!drop) return deny(ctx, 404, 'Live drop no encontrado');
    ctx.body = { data: drop };
  },

  async deleteLiveDrop(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const id = Number(ctx.params.id);
    if (!id) return deny(ctx, 400, 'Datos inválidos');
    const ok = await strapi.service('api::admin.admin').deleteLiveDrop(id);
    if (!ok) return deny(ctx, 404, 'Live drop no encontrado');
    ctx.body = { ok: true };
  },

  async featureLiveDrop(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    const id = Number(ctx.params.id);
    const isFeatured = Boolean(ctx.request.body?.isFeatured);
    if (!id) return deny(ctx, 400, 'Datos inválidos');
    const drop = await strapi.service('api::admin.admin').setLiveDropFeatured(id, isFeatured);
    if (!drop) return deny(ctx, 404, 'Live drop no encontrado');
    ctx.body = { data: drop };
  },

  async siteConfig(ctx: any) {
    if (!(await this.requireStaff(ctx))) return deny(ctx);
    ctx.body = { data: await strapi.service('api::admin.admin').getSiteConfig() };
  },

  async updateSiteConfig(ctx: any) {
    if (!(await this.requireSuperAdmin(ctx))) return deny(ctx);
    const body = ctx.request.body || {};
    const data = await strapi.service('api::admin.admin').updateSiteConfig(body);
    ctx.body = { data };
  },
});
