export default {
  routes: [
    {
      method: 'GET',
      path: '/site-config',
      handler: 'site-config.getPublic',
      config: {
        auth: false,
        policies: [],
      },
    },
  ],
};
