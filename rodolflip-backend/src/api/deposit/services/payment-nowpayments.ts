import type { Core } from '@strapi/strapi';
import crypto from 'node:crypto';

const API_BASE = 'https://api.nowpayments.io/v1';

function getApiKey() {
  const key = process.env.NOWPAYMENTS_API_KEY;
  if (!key) throw new Error('NOWPAYMENTS_API_KEY is not configured');
  return key;
}

function resolveBackendUrl(strapi: Core.Strapi) {
  const envUrl =
    process.env.PUBLIC_BACKEND_URL || process.env.PUBLIC_URL || process.env.BACKEND_URL;
  if (envUrl) return envUrl.replace(/\/$/, '');
  const port = strapi.config.get('server.port', 1337);
  const protocol = process.env.NODE_ENV === 'production' ? 'https' : 'http';
  return `${protocol}://localhost:${port}`;
}

function resolveFrontendUrl() {
  return (process.env.FRONTEND_URL || 'http://localhost:8081').replace(/\/$/, '');
}

async function npFetch(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': getApiKey(),
      ...(options.headers as Record<string, string>),
    },
  });
  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!response.ok) {
    throw new Error(`NowPayments API error (${response.status}): ${text}`);
  }
  return body as Record<string, unknown>;
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async createPayment(params: {
    depositId: number;
    amountUsd: number;
    payCurrency: string;
    idempotencyKey: string;
  }) {
    const backend = resolveBackendUrl(strapi);
    const frontend = resolveFrontendUrl();

    const payment = await npFetch('/payment', {
      method: 'POST',
      body: JSON.stringify({
        price_amount: params.amountUsd,
        price_currency: 'usd',
        pay_currency: params.payCurrency,
        order_id: String(params.depositId),
        order_description: `Rodolflip deposit #${params.depositId}`,
        ipn_callback_url: `${backend}/api/webhooks/nowpayments`,
        success_url: `${frontend}/deposit/return?status=success&deposit_id=${params.depositId}`,
        cancel_url: `${frontend}/deposit/return?status=cancelled&deposit_id=${params.depositId}`,
      }),
    });

    const paymentId = String(payment.payment_id ?? payment.id ?? '');
    const payAddress = String(payment.pay_address ?? '');
    const payAmount = Number(payment.pay_amount ?? 0);
    const payCurrency = String(payment.pay_currency ?? params.payCurrency);

    if (!payAddress) {
      throw new Error('NowPayments did not return a deposit address');
    }

    return {
      externalId: paymentId,
      payAddress,
      payAmount,
      payCurrency,
      metadata: payment,
    };
  },

  sortObject(obj: Record<string, unknown>): Record<string, unknown> {
    return Object.keys(obj)
      .sort()
      .reduce(
        (acc, key) => {
          const val = obj[key];
          acc[key] =
            val && typeof val === 'object' && !Array.isArray(val)
              ? this.sortObject(val as Record<string, unknown>)
              : val;
          return acc;
        },
        {} as Record<string, unknown>
      );
  },

  verifyIpnSignature(payload: Record<string, unknown>, signature: string | undefined) {
    const secret = process.env.NOWPAYMENTS_IPN_SECRET;
    if (!secret) {
      if (process.env.NODE_ENV !== 'production') return true;
      throw new Error('NOWPAYMENTS_IPN_SECRET is not configured');
    }
    if (!signature) return false;
    const sorted = this.sortObject(payload);
    const raw = JSON.stringify(sorted);
    const expected = crypto.createHmac('sha512', secret).update(raw).digest('hex');
    return expected === signature;
  },

  isPaidStatus(status: string) {
    const normalized = status.toLowerCase();
    return ['finished', 'confirmed', 'sending'].includes(normalized);
  },

  isFailedStatus(status: string) {
    const normalized = status.toLowerCase();
    return ['failed', 'refunded', 'expired'].includes(normalized);
  },
});
