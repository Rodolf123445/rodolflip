/** Custom routes must load before core collection routes (see Strapi load order). */
export default {
  routes: [
    {
      method: 'GET',
      path: '/live-drops',
      handler: 'live-drop.list',
      config: {
        auth: false,
        policies: [],
      },
    },
    {
      method: 'POST',
      path: '/live-drops',
      handler: 'live-drop.record',
      config: {
        auth: false,
        policies: [],
      },
    },
  ],
};
