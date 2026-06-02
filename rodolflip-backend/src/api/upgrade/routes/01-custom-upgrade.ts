/** Custom routes must load before core collection routes. */
export default {
  routes: [
    {
      method: 'POST',
      path: '/upgrade/perform',
      handler: 'upgrade.perform',
      config: {
        auth: false,
        policies: [],
      },
    },
    {
      method: 'POST',
      path: '/upgrade/play',
      handler: 'upgrade.perform',
      config: {
        auth: false,
        policies: [],
      },
    },
    {
      method: 'GET',
      path: '/upgrade/chance',
      handler: 'upgrade.previewChance',
      config: {
        auth: false,
        policies: [],
      },
    },
  ],
};
