export default {
  routes: [
    {
      method: 'GET',
      path: '/deposits/methods',
      handler: 'deposit.methods',
      config: { auth: false, policies: [] },
    },
    {
      method: 'POST',
      path: '/deposits/create',
      handler: 'deposit.create',
      config: { auth: false, policies: [] },
    },
    {
      method: 'GET',
      path: '/deposits/me',
      handler: 'deposit.myHistory',
      config: { auth: false, policies: [] },
    },
    {
      method: 'GET',
      path: '/deposits/:id',
      handler: 'deposit.findOne',
      config: { auth: false, policies: [] },
    },
    {
      method: 'POST',
      path: '/deposits/:id/cancel',
      handler: 'deposit.cancel',
      config: { auth: false, policies: [] },
    },
    {
      method: 'POST',
      path: '/webhooks/stripe',
      handler: 'deposit.stripeWebhook',
      config: { auth: false, policies: [] },
    },
    {
      method: 'POST',
      path: '/webhooks/mercadopago',
      handler: 'deposit.mercadopagoWebhook',
      config: { auth: false, policies: [] },
    },
    {
      method: 'POST',
      path: '/webhooks/nowpayments',
      handler: 'deposit.nowpaymentsWebhook',
      config: { auth: false, policies: [] },
    },
  ],
};
