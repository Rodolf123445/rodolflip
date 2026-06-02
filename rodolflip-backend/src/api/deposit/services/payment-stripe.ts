import type { Core } from '@strapi/strapi';
import Stripe from 'stripe';

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }
  return new Stripe(key);
}

function resolveFrontendUrl() {
  return (process.env.FRONTEND_URL || 'http://localhost:8081').replace(/\/$/, '');
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async createCheckoutSession(params: {
    depositId: number;
    amountUsd: number;
    methodId: string;
    userId: number;
    idempotencyKey: string;
  }) {
    const stripe = getStripe();
    const frontend = resolveFrontendUrl();

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            unit_amount: Math.round(params.amountUsd * 100),
            product_data: {
              name: `Rodolflip deposit #${params.depositId}`,
              description: `Balance top-up (${params.methodId})`,
            },
          },
          quantity: 1,
        },
      ],
      metadata: {
        depositId: String(params.depositId),
        userId: String(params.userId),
        methodId: params.methodId,
        idempotencyKey: params.idempotencyKey,
      },
      success_url: `${frontend}/deposit/return?status=success&deposit_id=${params.depositId}`,
      cancel_url: `${frontend}/deposit/return?status=cancelled&deposit_id=${params.depositId}`,
    });

    return {
      externalId: session.id,
      checkoutUrl: session.url,
      metadata: { sessionId: session.id },
    };
  },

  verifyWebhook(rawBody: Buffer, signature: string | undefined) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) {
      throw new Error('STRIPE_WEBHOOK_SECRET is not configured');
    }
    if (!signature) {
      throw new Error('Missing Stripe-Signature header');
    }
    const stripe = getStripe();
    return stripe.webhooks.constructEvent(rawBody, signature, secret);
  },

  async handleWebhookEvent(event: { type: string; data: { object: Record<string, unknown> } }) {
    const depositService = strapi.service('api::deposit.deposit');

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      if (session.payment_status !== 'paid') return { handled: false };
      const metadata = (session.metadata ?? {}) as Record<string, string>;
      const depositId = Number(metadata.depositId);
      if (!depositId) return { handled: false };
      await depositService.completeDeposit(depositId, {
        externalId: String(session.id ?? ''),
        providerPayload: session,
      });
      return { handled: true };
    }

    if (event.type === 'checkout.session.expired') {
      const session = event.data.object;
      const metadata = (session.metadata ?? {}) as Record<string, string>;
      const depositId = Number(metadata.depositId);
      if (depositId) {
        await depositService.markCancelled(depositId, 'Checkout session expired');
      }
      return { handled: true };
    }

    if (event.type === 'payment_intent.payment_failed') {
      const intent = event.data.object;
      const metadata = (intent.metadata ?? {}) as Record<string, string>;
      const depositId = Number(metadata.depositId);
      const lastError = intent.last_payment_error as { message?: string } | undefined;
      if (depositId) {
        await depositService.markFailed(depositId, lastError?.message || 'Payment failed');
      }
      return { handled: true };
    }

    return { handled: false };
  },
});
