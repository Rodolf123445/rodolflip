import crypto from 'node:crypto';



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



const MAX_UPGRADE_CHANCE_PERCENT = 95;

const DEFAULT_UPGRADE_MARGIN_PERCENT = 5;



export type ChanceBreakdown = {

  fromSkinValue: number;

  balanceAdded: number;

  fromValue: number;

  targetPrice: number;

  chanceBase: number;

  siteMarginPercent: number;

  chanceFinal: number;

};



export type PerformUpgradeInput = {

  inventoryItemId?: number | null;

  balanceAdded: number;

  targetSkinId: string;

  testForceLose?: boolean;

  clientSeed?: string;

};



export type UpgradeTargetItemSnapshot = {

  id: string;

  name: string;

  weapon: string;

  priceUsd: number;

  imageUrl: string;

  rarity: string;

  marketHashName: string;

};



export type UpgradeProvablyFairSnapshot = {

  serverSeedHash: string;

  nonce: string;

  clientSeed: string | null;

};



export type PerformUpgradeResult = {

  result: 'WIN' | 'LOSE';

  success: boolean;

  chance: number;

  chanceBase: number;

  siteMarginPercent: number;

  random: number;

  rollValue: number;

  targetItem: UpgradeTargetItemSnapshot;

  provablyFair: UpgradeProvablyFairSnapshot;

  fromSkinValue: number;

  balanceAdded: number;

  fromValue: number;

  targetPrice: number;

  balance: number;

  inventory: InventoryItemRow[];

  wonInventoryItem: InventoryItemRow | null;

  upgradeRecordId: number;

};



function roundMoney(n: number) {

  return Math.round(n * 100) / 100;

}



function roundChancePercent(n: number) {

  if (!Number.isFinite(n)) return 0;

  return Math.round(n * 1_000_000) / 1_000_000;

}



function getMaxBalanceForUpgrade(

  fromSkinValue: number,

  targetPriceUsd: number,

  userBalance: number,

): number {

  if (fromSkinValue <= 0 || targetPriceUsd <= fromSkinValue || userBalance <= 0) return 0;

  const maxFromValue = (targetPriceUsd * MAX_UPGRADE_CHANCE_PERCENT) / 100;

  const maxByChance = Math.max(0, maxFromValue - fromSkinValue);

  return roundMoney(Math.min(userBalance, maxByChance));

}



export function calculateChance(

  inputValue: number,

  targetPrice: number,

  houseEdge = 0,

): number {

  if (!inputValue || !targetPrice) return 0;

  if (targetPrice <= inputValue) return 0;



  const chanceBase = roundChancePercent((inputValue / targetPrice) * 100);

  return Math.max(roundChancePercent(chanceBase - houseEdge), 0);

}



export function computeChanceBreakdown(

  fromSkinValue: number,

  balanceAdded: number,

  targetPrice: number,

  siteMarginPercent: number,

): ChanceBreakdown {

  const skinVal = roundMoney(Math.max(0, fromSkinValue));

  const balance = roundMoney(Math.max(0, balanceAdded));

  const fromValue = roundMoney(skinVal + balance);

  const target = roundMoney(targetPrice);

  const margin = roundChancePercent(Math.max(0, siteMarginPercent));



  let chanceBase = 0;

  if (fromValue > 0 && target > fromValue) {

    chanceBase = roundChancePercent((fromValue / target) * 100);

  }



  const chanceFinal = Math.min(

    MAX_UPGRADE_CHANCE_PERCENT,

    calculateChance(fromValue, target, margin),

  );



  return {

    fromSkinValue: skinVal,

    balanceAdded: balance,

    fromValue,

    targetPrice: target,

    chanceBase,

    siteMarginPercent: margin,

    chanceFinal,

  };

}



async function getUpgradeMarginPercent(strapi: Core.Strapi): Promise<number> {

  const row = await strapi.db.query('api::site-stat.site-stat').findOne();

  const margin = Number((row as Record<string, unknown> | null)?.upgradeMarginPercent);

  if (!Number.isFinite(margin) || margin < 0) return DEFAULT_UPGRADE_MARGIN_PERCENT;

  return roundMoney(Math.min(50, margin));

}



/** Roll 0–100 inclusive; gana si roll <= chanceFinal. */

function rollUpgradeOutcome(chanceFinal: number) {

  const serverSeed = crypto.randomBytes(32).toString('hex');

  const serverSeedHash = crypto.createHash('sha256').update(serverSeed).digest('hex');

  const nonce = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

  const rollValue = roundMoney(crypto.randomInt(0, 10_001) / 100);

  const success = chanceFinal > 0 && rollValue <= chanceFinal;

  return { rollValue, success, serverSeed, serverSeedHash, nonce, clientSeed: '' };

}



async function listUserInventory(strapi: Core.Strapi, userId: number): Promise<InventoryItemRow[]> {

  const rows = await strapi.db.query(INVENTORY_UID).findMany({

    where: activeInventoryWhere(userId),

    orderBy: { acquiredAt: 'desc' },

  });

  return rows
    .filter((row) => isActiveInventoryStatus((row as Record<string, unknown>).status))
    .map((row) => {

    const r = row as Record<string, unknown>;

    return {

      id: Number(r.id),

      userId: Number(r.userId),

      skinId: String(r.skinId ?? ''),

      skinName: String(r.skinName ?? ''),

      skinWeapon: String(r.skinWeapon ?? ''),

      skinImageUrl: String(r.skinImageUrl ?? ''),

      skinPriceUsd: Number(r.skinPriceUsd ?? 0),

      skinRarity: String(r.skinRarity ?? 'common'),

      skinMarketHashName: String(r.skinMarketHashName ?? ''),

      acquiredAt: String(r.acquiredAt ?? r.createdAt ?? new Date().toISOString()),

    };

  });

}



export default ({ strapi }: { strapi: Core.Strapi }) => ({

  computeChanceBreakdown,

  clampBalanceAdded(

    balanceAdded: number,

    fromSkinValue: number,

    targetPrice: number,

    userBalance: number,

  ) {

    return Math.min(

      roundMoney(Math.max(0, balanceAdded)),

      getMaxBalanceForUpgrade(fromSkinValue, targetPrice, userBalance),

    );

  },

  getUpgradeMarginPercent: () => getUpgradeMarginPercent(strapi),



  /** @deprecated Usar computeChanceBreakdown */

  computeChance(fromValue: number, targetPrice: number) {

    return computeChanceBreakdown(fromValue, 0, targetPrice, 0).chanceBase;

  },



  async previewChance(

    fromSkinValue: number,

    balanceAdded: number,

    targetPrice: number,

  ): Promise<ChanceBreakdown> {

    const margin = await getUpgradeMarginPercent(strapi);

    return computeChanceBreakdown(fromSkinValue, balanceAdded, targetPrice, margin);

  },



  async performUpgrade(

    user: Record<string, unknown>,

    input: PerformUpgradeInput,

  ): Promise<{ ok: true; data: PerformUpgradeResult } | { ok: false; error: string; status: number }> {

    const userId = Number(user.id);

    let balanceAdded = roundMoney(Math.max(0, Number(input.balanceAdded) || 0));

    const targetSkinId = String(input.targetSkinId ?? '').trim();

    const inventoryItemId =

      input.inventoryItemId != null && Number.isFinite(Number(input.inventoryItemId))

        ? Number(input.inventoryItemId)

        : null;



    if (!targetSkinId) {

      return { ok: false, error: 'Selecciona un skin objetivo', status: 400 };

    }



    const userBalance = Number(user.balance ?? 0);

    if (balanceAdded > userBalance) {

      return { ok: false, error: 'Saldo insuficiente', status: 400 };

    }



    if (inventoryItemId == null || !Number.isFinite(inventoryItemId)) {

      return { ok: false, error: 'Selecciona un skin de origen de tu inventario', status: 400 };

    }



    const sourceRow = (await strapi.db.query(INVENTORY_UID).findOne({

      where: { id: inventoryItemId, userId },

    })) as Record<string, unknown> | null;



    if (!sourceRow) {

      return { ok: false, error: 'El skin de origen no pertenece a tu inventario', status: 400 };

    }

    if (!isActiveInventoryStatus(sourceRow.status)) {

      return { ok: false, error: 'El skin de origen ya no está disponible', status: 400 };

    }



    const fromSkinValue = Number(sourceRow.skinPriceUsd ?? 0);

    if (fromSkinValue <= 0) {

      return { ok: false, error: 'El skin de origen no tiene un valor válido', status: 400 };

    }



    const targetDoc = await strapi.documents(SKIN_UID).findOne({

      documentId: targetSkinId,

    });



    if (!targetDoc || targetDoc.active === false) {

      return { ok: false, error: 'El skin objetivo no existe', status: 400 };

    }



    const target = mapCatalogSkin(targetDoc as Record<string, unknown>);

    if (!target.skinImageUrl || target.skinPriceUsd <= 0) {

      return { ok: false, error: 'El skin objetivo no es válido', status: 400 };

    }



    if (target.skinPriceUsd <= fromSkinValue) {

      return {

        ok: false,

        error: 'El skin objetivo debe valer más que el skin de origen',

        status: 400,

      };

    }



    balanceAdded = Math.min(

      balanceAdded,

      getMaxBalanceForUpgrade(fromSkinValue, target.skinPriceUsd, userBalance),

    );



    const margin = await getUpgradeMarginPercent(strapi);

    const breakdown = computeChanceBreakdown(

      fromSkinValue,

      balanceAdded,

      target.skinPriceUsd,

      margin,

    );



    const clientSeed = String(input.clientSeed ?? '').trim().slice(0, 64);

    let { rollValue, success, serverSeed, serverSeedHash, nonce } = rollUpgradeOutcome(

      breakdown.chanceFinal,

    );

    if (clientSeed) {

      nonce = `${nonce}-${clientSeed.slice(0, 16)}`;

    }



    const provablyFair: UpgradeProvablyFairSnapshot = {

      serverSeedHash,

      nonce,

      clientSeed: clientSeed || null,

    };



    const targetItem: UpgradeTargetItemSnapshot = {

      id: target.skinId,

      name: target.skinName,

      weapon: target.skinWeapon,

      priceUsd: target.skinPriceUsd,

      imageUrl: target.skinImageUrl,

      rarity: target.skinRarity,

      marketHashName: target.skinMarketHashName,

    };



    if (Boolean(user.isPageUser) && input.testForceLose) {

      success = false;

      rollValue = Math.min(100, breakdown.chanceFinal + 0.01);

    }



    await strapi.db.query(INVENTORY_UID).update({
      where: { id: inventoryItemId },
      data: { status: success ? INVENTORY_STATUS.UPGRADED : INVENTORY_STATUS.LOST },
    });



    if (balanceAdded > 0) {

      const nextBalance = Math.max(0, roundMoney(userBalance - balanceAdded));

      await strapi.db.query('api::user.user').update({

        where: { id: userId },

        data: { balance: nextBalance },

      });

      user.balance = nextBalance;

    }



    let wonInventoryItem: InventoryItemRow | null = null;



    if (success) {

      const created = await strapi.db.query(INVENTORY_UID).create({

        data: {

          userId,

          skinId: target.skinId,

          skinName: target.skinName,

          skinWeapon: target.skinWeapon,

          skinImageUrl: target.skinImageUrl,

          skinPriceUsd: target.skinPriceUsd,

          skinRarity: target.skinRarity,

          skinMarketHashName: target.skinMarketHashName,

          status: INVENTORY_STATUS.ACTIVE,

          itemType: 'skin',

          acquiredAt: new Date().toISOString(),

        },

      });

      const row = created as Record<string, unknown>;

      wonInventoryItem = {

        id: Number(row.id),

        userId,

        skinId: target.skinId,

        skinName: target.skinName,

        skinWeapon: target.skinWeapon,

        skinImageUrl: target.skinImageUrl,

        skinPriceUsd: target.skinPriceUsd,

        skinRarity: target.skinRarity,

        skinMarketHashName: target.skinMarketHashName,

        acquiredAt: String(row.acquiredAt ?? new Date().toISOString()),

      };



      if (!user.isPageUser) {

        const multiplier = Math.max(1, Math.floor(target.skinPriceUsd / breakdown.fromValue));

        await strapi.service('api::live-drop.live-drop').createDrop({

          username: String(user.username ?? ''),

          avatar: String(user.avatar ?? ''),

          ...target,

          multiplier,

        });

      }

    }



    const record = await strapi.db.query(UPGRADE_RECORD_UID).create({

      data: {

        userId,

        inventoryItemId,

        balanceUsed: balanceAdded,

        fromValue: breakdown.fromValue,

        targetSkinId: target.skinId,

        targetSkinName: target.skinName,

        targetSkinWeapon: target.skinWeapon,

        targetSkinImageUrl: target.skinImageUrl,

        targetSkinPriceUsd: target.skinPriceUsd,

        targetSkinRarity: target.skinRarity,

        targetSkinMarketHashName: target.skinMarketHashName,

        fromSkinId: String(sourceRow.skinId ?? ''),

        fromSkinName: String(sourceRow.skinName ?? ''),

        fromSkinWeapon: String(sourceRow.skinWeapon ?? ''),

        fromSkinImageUrl: String(sourceRow.skinImageUrl ?? ''),

        fromSkinPriceUsd: fromSkinValue,

        fromSkinRarity: String(sourceRow.skinRarity ?? ''),

        chanceBase: breakdown.chanceBase,

        siteMarginPercent: breakdown.siteMarginPercent,

        chance: breakdown.chanceFinal,

        rollValue,

        serverSeedHash,

        serverSeed,

        clientSeed: clientSeed || null,

        nonce,

        success,

      },

    });



    if (!user.isPageUser) {

      await strapi.service('api::site-stat.site-stat').incrementTotalUpgrades();

    }



    const inventory = await listUserInventory(strapi, userId);

    const updatedUser = await strapi.db.query('api::user.user').findOne({ where: { id: userId } });



    return {

      ok: true,

      data: {

        result: success ? 'WIN' : 'LOSE',

        success,

        chance: breakdown.chanceFinal,

        chanceBase: breakdown.chanceBase,

        siteMarginPercent: breakdown.siteMarginPercent,

        random: rollValue,

        rollValue,

        targetItem,

        provablyFair,

        fromSkinValue: breakdown.fromSkinValue,

        balanceAdded: breakdown.balanceAdded,

        fromValue: breakdown.fromValue,

        targetPrice: breakdown.targetPrice,

        balance: Number(updatedUser?.balance ?? user.balance ?? 0),

        inventory,

        wonInventoryItem,

        upgradeRecordId: Number((record as Record<string, unknown>).id),

      },

    };

  },

});

