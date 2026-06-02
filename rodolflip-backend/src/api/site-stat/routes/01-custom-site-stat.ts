/** Custom routes must load before core single-type routes (see Strapi load order). */
export default {
  routes: [
    {
      method: 'GET',
      path: '/site-stats',
      handler: 'site-stat.getStats',
      config: {
        auth: false,
        policies: [],
      },
    },
    {
      method: 'POST',
      path: '/site-stats/presence',
      handler: 'site-stat.presence',
      config: {
        auth: false,
        policies: [],
      },
    },
    {
      method: 'POST',
      path: '/site-stats/presence/leave',
      handler: 'site-stat.leave',
      config: {
        auth: false,
        policies: [],
      },
    },
    {
      method: 'POST',
      path: '/site-stats/upgrade',
      handler: 'site-stat.recordUpgrade',
      config: {
        auth: false,
        policies: [],
      },
    },
  ],
};
