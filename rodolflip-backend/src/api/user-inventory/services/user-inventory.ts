import type { Core } from '@strapi/strapi';

import type { InventoryItemRow } from '../../admin/services/admin';
import { mapCatalogSkin } from '../../../utils/catalog-skin';
import {
  INVENTORY_STATUS,
  activeInventoryWhere,
  isActiveInventoryStatus,
} from '../../../utils/inventory-status';

const INVENTORY_UID = 'api::user-inventory.user-inventory';
const SKIN_UID = 'api::skin.skin';
const UPGRADE_RECORD_UID = 'api::upgrade-record.upgrade-record';

function roundMoney(n: number) {
  return Math.round(n * 100) / 100;
}

function serializeInventory(row: Record<string, unknown>): InventoryItemRow {
  return {
    id: Number(row.id),
    userId: Number(row.userId),
    skinId: String(row.skinId ?? ''),
    skinName: String(row.skinName ?? ''),
    skinWeapon: String(row.skinWeapon ?? ''),
    skinImageUrl: String(row.skinImageUrl ?? ''),
    skinPriceUsd: Number(row.skinPriceUsd ?? 0),
    skinRarity: String(row.skinRarity ?? 'common'),
    skinMarketHashName: String(row.skinMarketHashName ?? ''),
    acquiredAt: String(row.acquiredAt ?? row.createdAt ?? new Date().toISOString()),
  };
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  serializeInventory,

  async listForUser(userId: number): Promise<InventoryItemRow[]> {
    const rows = await strapi.db.query(INVENTORY_UID).findMany({
      where: activeInventoryWhere(userId),
      orderBy: { acquiredAt: 'desc' },
    });
    return rows
      .filter((row) => isActiveInventoryStatus((row as Record<string, unknown>).status))
      .map((row) => serializeInventory(row as Record<string, unknown>));
  },

  async buyCatalogSkin(
    userId: number,
    catalogSkinId: string,
  ): Promise<
    | { ok: true; balance: number; item: InventoryItemRow; inventory: InventoryItemRow[] }
    | { ok: false; error: string; status: number }
  > {
    const skinId = String(catalogSkinId ?? '').trim();
    if (!skinId) {
      return { ok: false, error: 'Selecciona un skin para comprar', status: 400 };
    }

    const targetDoc = await strapi.documents(SKIN_UID).findOne({
      documentId: skinId,
    });

    if (!targetDoc || targetDoc.active === false) {
      return { ok: false, error: 'El skin no está disponible en la tienda', status: 404 };
    }

    const skin = mapCatalogSkin(targetDoc as Record<string, unknown>);
    if (!skin.skinImageUrl || skin.skinPriceUsd <= 0) {
      return { ok: false, error: 'El skin no es válido', status: 400 };
    }

    const user = await strapi.db.query('api::user.user').findOne({ where: { id: userId } });
    if (!user) {
      return { ok: false, error: 'Usuario no encontrado', status: 404 };
    }

    const price = roundMoney(skin.skinPriceUsd);
    const currentBalance = roundMoney(Number(user.balance ?? 0));
    if (currentBalance < price) {
      return { ok: false, error: 'Saldo insuficiente', status: 400 };
    }

    const nextBalance = roundMoney(currentBalance - price);
    await strapi.db.query('api::user.user').update({
      where: { id: userId },
      data: { balance: nextBalance },
    });

    const created = await strapi.db.query(INVENTORY_UID).create({
      data: {
        userId,
        ...skin,
        status: INVENTORY_STATUS.ACTIVE,
        itemType: 'skin',
        acquiredAt: new Date().toISOString(),
      },
    });

    const item = serializeInventory(created as Record<string, unknown>);
    const inventory = await this.listForUser(userId);

    return { ok: true, balance: nextBalance, item, inventory };
  },

  async sellItem(
    userId: number,
    inventoryId: number,
  ): Promise<{ ok: true; balance: number } | { ok: false; error: string; status: number }> {
    const row = await strapi.db.query(INVENTORY_UID).findOne({
      where: { id: inventoryId, userId },
    });
    if (!row) {
      return { ok: false, error: 'El objeto no está en tu inventario', status: 404 };
    }

    const status = (row as Record<string, unknown>).status;
    if (!isActiveInventoryStatus(status)) {
      return { ok: false, error: 'Este objeto ya no está disponible para vender', status: 400 };
    }

    const price = roundMoney(Number((row as Record<string, unknown>).skinPriceUsd ?? 0));
    await strapi.db.query(INVENTORY_UID).update({
      where: { id: inventoryId },
      data: { status: INVENTORY_STATUS.SOLD },
    });

    const user = await strapi.db.query('api::user.user').findOne({ where: { id: userId } });
    const current = roundMoney(Number(user?.balance ?? 0));
    const next = roundMoney(current + price);
    await strapi.db.query('api::user.user').update({
      where: { id: userId },
      data: { balance: next },
    });

    return { ok: true, balance: next };
  },

  async listUpgradeHistory(userId: number, limit = 50) {
    const capped = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const rows = await strapi.db.query(UPGRADE_RECORD_UID).findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      limit: capped,
    });
    return rows.map((row) => {
      const r = row as Record<string, unknown>;
      return {
        id: Number(r.id),
        success: Boolean(r.success),
        chance: Number(r.chance ?? 0),
        fromValue: Number(r.fromValue ?? 0),
        balanceUsed: Number(r.balanceUsed ?? 0),
        date: String(r.createdAt ?? new Date().toISOString()),
        from: r.fromSkinName
          ? {
              id: String(r.fromSkinId ?? ''),
              name: String(r.fromSkinName ?? ''),
              weapon: String(r.fromSkinWeapon ?? ''),
              priceUsd: Number(r.fromSkinPriceUsd ?? 0),
              imageUrl: String(r.fromSkinImageUrl ?? ''),
              rarity: String(r.fromSkinRarity ?? 'common'),
            }
          : null,
        to: {
          id: String(r.targetSkinId ?? ''),
          name: String(r.targetSkinName ?? ''),
          weapon: String(r.targetSkinWeapon ?? ''),
          priceUsd: Number(r.targetSkinPriceUsd ?? 0),
          imageUrl: String(r.targetSkinImageUrl ?? ''),
          rarity: String(r.targetSkinRarity ?? 'common'),
        },
      };
    });
  },
});
