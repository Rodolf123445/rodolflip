import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async create(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const user = await authService.requireAuthenticatedUser(ctx);
    if (!user) {
      ctx.status = 401;
      ctx.body = { error: 'Inicia sesión con Steam para depositar' };
      return;
    }
    if (user.isBanned) {
      ctx.status = 403;
      ctx.body = { error: 'Tu cuenta está suspendida' };
      return;
    }

    const body = (ctx.request.body ?? {}) as Record<string, unknown>;
    const methodId = String(body.methodId ?? '').trim();
    const amount = Number(body.amount ?? 0);

    const depositService = strapi.service('api::deposit.deposit');
    const result = await depositService.createDeposit(Number(user.id), methodId, amount);

    if (!result.ok) {
      ctx.status = result.status;
      ctx.body = { error: result.error };
      return;
    }

    ctx.body = { data: result.data };
  },

  async findOne(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const user = await authService.requireAuthenticatedUser(ctx);
    if (!user) {
      ctx.status = 401;
      ctx.body = { error: 'No autenticado' };
      return;
    }

    const depositId = Number(ctx.params.id);
    if (!Number.isFinite(depositId)) {
      ctx.status = 400;
      ctx.body = { error: 'ID inválido' };
      return;
    }

    const depositService = strapi.service('api::deposit.deposit');
    const deposit = await depositService.getDepositForUser(depositId, Number(user.id));
    if (!deposit) {
      ctx.status = 404;
      ctx.body = { error: 'Depósito no encontrado' };
      return;
    }

    ctx.body = { data: deposit };
  },

  async myHistory(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const user = await authService.requireAuthenticatedUser(ctx);
    if (!user) {
      ctx.status = 401;
      ctx.body = { error: 'No autenticado' };
      return;
    }

    const limit = Math.min(100, Math.max(1, Number(ctx.query?.limit ?? 50)));
    const depositService = strapi.service('api::deposit.deposit');
    const deposits = await depositService.listUserDeposits(Number(user.id), limit);
    ctx.body = { data: deposits };
  },

  async cancel(ctx: any) {
    const authService = strapi.service('api::auth.auth');
    const user = await authService.requireAuthenticatedUser(ctx);
    if (!user) {
      ctx.status = 401;
      ctx.body = { error: 'No autenticado' };
      return;
    }

    const depositId = Number(ctx.params.id);
    const depositService = strapi.service('api::deposit.deposit');
    const existing = await depositService.getDepositForUser(depositId, Number(user.id));
    if (!existing) {
      ctx.status = 404;
      ctx.body = { error: 'Depósito no encontrado' };
      return;
    }
    if (existing.status !== 'pending') {
      ctx.status = 400;
      ctx.body = { error: 'Solo se pueden cancelar depósitos pendientes' };
      return;
    }

    const updated = await depositService.markCancelled(depositId, 'Cancelado por el usuario');
    ctx.body = { data: updated };
  },

  async stripeWebhook(ctx: any) {
    try {
      const rawBody = (ctx.state.rawBody as Buffer) || Buffer.from(JSON.stringify(ctx.request.body ?? {}));
      const signature = ctx.request.headers['stripe-signature'] as string | undefined;
      const stripe = strapi.service('api::deposit.payment-stripe');
      const event = stripe.verifyWebhook(rawBody, signature);
      await stripe.handleWebhookEvent(event);
      ctx.body = { received: true };
    } catch (err) {
      strapi.log.warn('[webhook/stripe]', err);
      ctx.status = 400;
      ctx.body = { error: err instanceof Error ? err.message : 'Webhook error' };
    }
  },

  async mercadopagoWebhook(ctx: any) {
    try {
      const query = ctx.query ?? {};
      const body = (ctx.request.body ?? {}) as Record<string, unknown>;
      const bodyData = body.data as Record<string, unknown> | undefined;
      let dataId = String(query['data.id'] ?? query.id ?? bodyData?.id ?? '');
      const topic = String(query.topic ?? query.type ?? body.type ?? '');

      const mp = strapi.service('api::deposit.payment-mercadopago');
      const xSignature = ctx.request.headers['x-signature'] as string | undefined;
      const xRequestId = ctx.request.headers['x-request-id'] as string | undefined;

      if (dataId && !mp.verifyWebhookSignature(xSignature, xRequestId, dataId)) {
        ctx.status = 401;
        ctx.body = { error: 'Invalid signature' };
        return;
      }

      const depositService = strapi.service('api::deposit.deposit');

      if (topic === 'payment' || body.type === 'payment') {
        const paymentId = String(bodyData?.id ?? query['data.id'] ?? dataId);
        if (paymentId) {
          await depositService.syncMercadoPagoPayment(paymentId);
        }
      }

      ctx.body = { received: true };
    } catch (err) {
      strapi.log.warn('[webhook/mercadopago]', err);
      ctx.status = 400;
      ctx.body = { error: err instanceof Error ? err.message : 'Webhook error' };
    }
  },

  async nowpaymentsWebhook(ctx: any) {
    try {
      const payload = (ctx.request.body ?? {}) as Record<string, unknown>;
      const signature = ctx.request.headers['x-nowpayments-sig'] as string | undefined;
      const np = strapi.service('api::deposit.payment-nowpayments');

      if (!np.verifyIpnSignature(payload, signature)) {
        ctx.status = 401;
        ctx.body = { error: 'Invalid signature' };
        return;
      }

      const depositService = strapi.service('api::deposit.deposit');
      await depositService.handleNowPaymentsIpn(payload);
      ctx.body = { received: true };
    } catch (err) {
      strapi.log.warn('[webhook/nowpayments]', err);
      ctx.status = 400;
      ctx.body = { error: err instanceof Error ? err.message : 'Webhook error' };
    }
  },

  async methods(ctx: any) {
    const { PAYMENT_METHODS } = await import('../config/payment-methods');
    const configured = PAYMENT_METHODS.filter((m) => {
      if (m.provider === 'stripe') return Boolean(process.env.STRIPE_SECRET_KEY);
      if (m.provider === 'mercadopago') return Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN);
      if (m.provider === 'nowpayments') return Boolean(process.env.NOWPAYMENTS_API_KEY);
      return false;
    });
    ctx.body = {
      data: configured.map((m) => ({
        id: m.id,
        name: m.name,
        category: m.category,
        provider: m.provider,
        minAmount: m.minAmount,
        bonus: m.bonusPercent ?? 0,
      })),
    };
  },
});
