import type { Core } from '@strapi/strapi';

/**
 * Staff roles for the Rodolflip app (Steam users in `api::user.user`):
 *
 * - **admin**: Users, site stats, live drops, inventory. Cannot edit site config
 *   or assign admin/super_admin roles.
 * - **super_admin**: Full access including site config and privileged roles.
 *
 * Promote the first account in Strapi Content Manager (User) or via SQL:
 * `UPDATE users_steam SET role = 'super_admin' WHERE id = 1;`
 *
 * Strapi Admin Panel (`/admin`) remains the CMS for content types.
 * The frontend `/admin/*` routes use cookie auth + these roles.
 */
export async function logStaffRolesGuide(strapi: Core.Strapi) {
  const admins = await strapi.db.query('api::user.user').findMany({
    where: { role: 'admin' },
  });
  const superAdmins = await strapi.db.query('api::user.user').findMany({
    where: { role: 'super_admin' },
  });
  const staffCount = admins.length + superAdmins.length;
  if (staffCount === 0) {
    strapi.log.warn(
      '[rodolflip] No hay usuarios admin/super_admin. Asigna role en Content Manager → User.',
    );
  }
}
