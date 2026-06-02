import crypto from 'node:crypto';

import type { Core } from '@strapi/strapi';

import {
  computeBonus,
  getPaymentMethod,
  roundMoney,
} from '../config/payment-methods';

type DepositRow = {
  id: number;
  userId: number;
  amount: number;
  bonusAmount: number;
  totalCredited: number;
  currency: string;
  methodId: string;
  provider: string;
  status: string;
  externalId?: string | null;
  idempotencyKey: string;
  checkoutUrl?: string | null;
  payAddress?: string | null;
  payAmount?: number | null;
  payCurrency?: string | null;
  providerMetadata?: unknown;
  failureReason?: string | null;
  creditedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

function serializeDeposit(row: DepositRow) {
  return {
    id: row.id,
    userId: row.userId,
    amount: roundMoney(Number(row.amount)),
    bonusAmount: roundMoney(Number(row.bonusAmount ?? 0)),
    totalCredited: roundMoney(Number(row.totalCredited)),
    currency: row.currency,
    methodId: row.methodId,
    provider: row.provider,
    status: row.status,
    statusLabel: statusLabel(row.status),
    externalId: row.externalId ?? null,
    checkoutUrl: row.checkoutUrl ?? null,
    payAddress: row.payAddress ?? null,
    payAmount: row.payAmount != null ? Number(row.payAmount) : null,
    payCurrency: row.payCurrency ?? null,
    failureReason: row.failureReason ?? null,
    creditedAt: row.creditedAt ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function statusLabel(status: string) {
  const map: Record<string, string> = {
    pending: 'Pendiente',
    paid: 'Pagado',
    cancelled: 'Cancelado',
    failed: 'Fallido',
  };
  return map[status] ?? status;
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  serializeDeposit,

  async createDeposit(userId: number, methodId: string, amountUsd: number) {
    const method = getPaymentMethod(methodId);
    if (!method) {
      return { ok: false as const, status: 400, error: 'Método de pago inválido' };
    }

    const amount = roundMoney(amountUsd);
    if (amount < method.minAmount) {
      return {
        ok: false as const,
        status: 400,
        error: `El monto mínimo para ${method.name} es $${method.minAmount}`,
      };
    }

    const bonusAmount = computeBonus(amount, method.bonusPercent);
    const totalCredited = roundMoney(amount + bonusAmount);
    const idempotencyKey = `dep_${userId}_${crypto.randomUUID()}`;

    const row = await strapi.db.query('api::deposit.deposit').create({
      data: {
        userId,
        amount,
        bonusAmount,
        totalCredited,
        currency: 'USD',
        methodId: method.id,
        provider: method.provider,
        status: 'pending',
        idempotencyKey,
      },
    });

    try {
      if (method.provider === 'stripe') {
        const stripe = strapi.service('api::deposit.payment-stripe');
        const session = await stripe.createCheckoutSession({
          depositId: row.id,
          amountUsd: amount,
          methodId: method.id,
          userId,
          idempotencyKey,
        });
        await strapi.db.query('api::deposit.deposit').update({
          where: { id: row.id },
          data: {
            externalId: session.externalId,
            checkoutUrl: session.checkoutUrl,
            providerMetadata: session.metadata,
          },
        });
        row.externalId = session.externalId;
        row.checkoutUrl = session.checkoutUrl;
      } else if (method.provider === 'mercadopago') {
        const mp = strapi.service('api::deposit.payment-mercadopago');
        const pref = await mp.createPreference({
          depositId: row.id,
          amountUsd: amount,
          userId,
          idempotencyKey,
        });
        await strapi.db.query('api::deposit.deposit').update({
          where: { id: row.id },
          data: {
            externalId: pref.externalId,
            checkoutUrl: pref.checkoutUrl,
            providerMetadata: pref.metadata,
          },
        });
        row.externalId = pref.externalId;
        row.checkoutUrl = pref.checkoutUrl;
      } else if (method.provider === 'nowpayments') {
        if (!method.nowpaymentsCurrency) {
          return { ok: false as const, status: 400, error: 'Moneda cripto no configurada' };
        }
        const np = strapi.service('api::deposit.payment-nowpayments');
        const payment = await np.createPayment({
          depositId: row.id,
          amountUsd: amount,
          payCurrency: method.nowpaymentsCurrency,
          idempotencyKey,
        });
        await strapi.db.query('api::deposit.deposit').update({
          where: { id: row.id },
          data: {
            externalId: payment.externalId,
            payAddress: payment.payAddress,
            payAmount: payment.payAmount,
            payCurrency: payment.payCurrency,
            providerMetadata: payment.metadata,
          },
        });
        row.externalId = payment.externalId;
        row.payAddress = payment.payAddress;
        row.payAmount = payment.payAmount;
        row.payCurrency = payment.payCurrency;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al crear el pago';
      await strapi.db.query('api::deposit.deposit').update({
        where: { id: row.id },
        data: { status: 'failed', failureReason: message },
      });
      row.status = 'failed';
      row.failureReason = message;
      return { ok: false as const, status: 502, error: message };
    }

    const fresh = await strapi.db.query('api::deposit.deposit').findOne({ where: { id: row.id } });
    return { ok: true as const, data: serializeDeposit(fresh as DepositRow) };
  },

  async getDepositForUser(depositId: number, userId: number) {
    const row = await strapi.db.query('api::deposit.deposit').findOne({
      where: { id: depositId, userId },
    });
    if (!row) return null;
    return serializeDeposit(row as DepositRow);
  },

  async listUserDeposits(userId: number, limit = 50) {
    const rows = await strapi.db.query('api::deposit.deposit').findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      limit,
    });
    return rows.map((r) => serializeDeposit(r as DepositRow));
  },

  async markCancelled(depositId: number, reason?: string) {
    const row = await strapi.db.query('api::deposit.deposit').findOne({ where: { id: depositId } });
    if (!row || row.status !== 'pending') return null;
    const updated = await strapi.db.query('api::deposit.deposit').update({
      where: { id: depositId },
      data: {
        status: 'cancelled',
        failureReason: reason ?? null,
      },
    });
    return serializeDeposit(updated as DepositRow);
  },

  async markFailed(depositId: number, reason?: string) {
    const row = await strapi.db.query('api::deposit.deposit').findOne({ where: { id: depositId } });
    if (!row || row.status === 'paid') return null;
    const updated = await strapi.db.query('api::deposit.deposit').update({
      where: { id: depositId },
      data: {
        status: 'failed',
        failureReason: reason ?? null,
      },
    });
    return serializeDeposit(updated as DepositRow);
  },

  /**
   * Idempotent: credits user balance only once when transitioning pending -> paid.
   */
  async completeDeposit(
    depositId: number,
    opts?: { externalId?: string; providerPayload?: unknown }
  ) {
    const row = await strapi.db.query('api::deposit.deposit').findOne({ where: { id: depositId } });
    if (!row) return { credited: false, reason: 'not_found' as const };

    if (row.status === 'paid') {
      return { credited: false, reason: 'already_paid' as const };
    }

    if (row.status !== 'pending') {
      return { credited: false, reason: 'invalid_status' as const };
    }

    const authService = strapi.service('api::auth.auth');
    const creditAmount = roundMoney(Number(row.totalCredited));
    await authService.updateUserBalance(Number(row.userId), creditAmount);

    const now = new Date().toISOString();
    const metadata =
      opts?.providerPayload != null
        ? {
            ...(typeof row.providerMetadata === 'object' && row.providerMetadata
              ? (row.providerMetadata as Record<string, unknown>)
              : {}),
            lastWebhook: opts.providerPayload,
          }
        : row.providerMetadata;

    await strapi.db.query('api::deposit.deposit').update({
      where: { id: depositId },
      data: {
        status: 'paid',
        creditedAt: now,
        externalId: opts?.externalId ?? row.externalId,
        providerMetadata: metadata,
        failureReason: null,
      },
    });

    strapi.log.info(`[deposit] #${depositId} paid — credited $${creditAmount} to user ${row.userId}`);
    return { credited: true, reason: 'ok' as const, amount: creditAmount };
  },

  async syncMercadoPagoPayment(paymentId: string) {
    const mp = strapi.service('api::deposit.payment-mercadopago');
    const payment = await mp.fetchPayment(paymentId);
    const depositId = Number(payment.external_reference);
    if (!depositId) return { handled: false };

    const status = String(payment.status ?? '');
    if (status === 'approved') {
      await this.completeDeposit(depositId, {
        externalId: String(payment.id),
        providerPayload: payment,
      });
      return { handled: true, depositId };
    }
    if (['rejected', 'cancelled'].includes(status)) {
      await this.markFailed(depositId, `Mercado Pago: ${status}`);
      return { handled: true, depositId };
    }
    return { handled: false, depositId };
  },

  async handleNowPaymentsIpn(payload: Record<string, unknown>) {
    const orderId = payload.order_id ?? payload.orderId;
    const depositId = Number(orderId);
    if (!depositId) return { handled: false };

    const np = strapi.service('api::deposit.payment-nowpayments');
    const status = String(payload.payment_status ?? payload.status ?? '');

    if (np.isPaidStatus(status)) {
      await this.completeDeposit(depositId, {
        externalId: String(payload.payment_id ?? payload.id ?? ''),
        providerPayload: payload,
      });
      return { handled: true };
    }
    if (np.isFailedStatus(status)) {
      await this.markFailed(depositId, `NowPayments: ${status}`);
      return { handled: true };
    }
    return { handled: false };
  },
});
