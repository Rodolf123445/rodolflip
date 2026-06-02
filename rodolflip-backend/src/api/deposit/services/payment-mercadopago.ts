import type { Core } from '@strapi/strapi';
import { MercadoPagoConfig, Preference } from 'mercadopago';

function getClient() {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) {
    throw new Error('MERCADOPAGO_ACCESS_TOKEN is not configured');
  }
  return new MercadoPagoConfig({ accessToken: token });
}

function resolveFrontendUrl() {
  return (process.env.FRONTEND_URL || 'http://localhost:8081').replace(/\/$/, '');
}

function resolveBackendUrl(strapi: Core.Strapi) {
  const envUrl =
    process.env.PUBLIC_BACKEND_URL || process.env.PUBLIC_URL || process.env.BACKEND_URL;
  if (envUrl) return envUrl.replace(/\/$/, '');
  const port = strapi.config.get('server.port', 1337);
  const protocol = process.env.NODE_ENV === 'production' ? 'https' : 'http';
  return `${protocol}://localhost:${port}`;
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async createPreference(params: {
    depositId: number;
    amountUsd: number;
    userId: number;
    idempotencyKey: string;
  }) {
    const client = getClient();
    const preference = new Preference(client);
    const frontend = resolveFrontendUrl();
    const backend = resolveBackendUrl(strapi);

    const currency = (process.env.MERCADOPAGO_CURRENCY || 'ARS').toUpperCase();
    let unitPrice = params.amountUsd;
    if (currency === 'ARS') {
      const rate = Number(process.env.MERCADOPAGO_USD_TO_ARS || 1000);
      unitPrice = Math.round(params.amountUsd * rate * 100) / 100;
    }

    const result = await preference.create({
      body: {
        items: [
          {
            id: String(params.depositId),
            title: `Rodolflip depósito #${params.depositId}`,
            quantity: 1,
            unit_price: unitPrice,
            currency_id: currency,
          },
        ],
        external_reference: String(params.depositId),
        metadata: {
          depositId: params.depositId,
          userId: params.userId,
          idempotencyKey: params.idempotencyKey,
        },
        notification_url: `${backend}/api/webhooks/mercadopago`,
        back_urls: {
          success: `${frontend}/deposit/return?status=success&deposit_id=${params.depositId}`,
          failure: `${frontend}/deposit/return?status=failed&deposit_id=${params.depositId}`,
          pending: `${frontend}/deposit/return?status=pending&deposit_id=${params.depositId}`,
        },
        auto_return: 'approved',
      },
    });

    const initPoint = result.init_point || result.sandbox_init_point;
    if (!initPoint) {
      throw new Error('Mercado Pago did not return a checkout URL');
    }

    return {
      externalId: result.id || String(params.depositId),
      checkoutUrl: initPoint,
      metadata: result,
    };
  },

  async fetchPayment(paymentId: string) {
    const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
    if (!token) throw new Error('MERCADOPAGO_ACCESS_TOKEN is not configured');

    const url = `https://api.mercadopago.com/v1/payments/${paymentId}`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Mercado Pago payment fetch failed: ${text}`);
    }
    return response.json();
  },

  verifyWebhookSignature(
    xSignature: string | undefined,
    xRequestId: string | undefined,
    dataId: string
  ) {
    const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
    if (!secret) {
      // Allow in dev when secret not set; production should always set it
      if (process.env.NODE_ENV !== 'production') return true;
      throw new Error('MERCADOPAGO_WEBHOOK_SECRET is not configured');
    }
    if (!xSignature) return false;

    const parts = Object.fromEntries(
      xSignature.split(',').map((p) => {
        const [k, v] = p.split('=');
        return [k.trim(), v.trim()];
      })
    );
    const ts = parts.ts;
    const v1 = parts.v1;
    if (!ts || !v1) return false;

    const crypto = require('node:crypto') as typeof import('node:crypto');
    const manifest = `id:${dataId};request-id:${xRequestId || ''};ts:${ts};`;
    const computed = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
    return computed === v1;
  },
});
