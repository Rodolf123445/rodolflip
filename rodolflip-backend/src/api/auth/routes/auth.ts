export default {
  routes: [
    {
      method: 'GET',
      path: '/auth/steam',
      handler: 'auth.steam',
      config: {
        auth: false,
      },
    },
    {
      method: 'GET',
      path: '/auth/steam/callback',
      handler: 'auth.steamCallback',
      config: {
        auth: false,
      },
    },
    {
      method: 'GET',
      path: '/auth/me',
      handler: 'auth.me',
      config: {
        auth: false,
      },
    },
    {
      method: 'POST',
      path: '/auth/logout',
      handler: 'auth.logout',
      config: {
        auth: false,
      },
    },
    {
      method: 'GET',
      path: '/auth/admin/users',
      handler: 'auth.adminUsers',
      config: {
        auth: false,
      },
    },
    {
      method: 'POST',
      path: '/auth/admin/users/add-balance',
      handler: 'auth.adminAddBalance',
      config: {
        auth: false,
      },
    },
    {
      method: 'POST',
      path: '/auth/admin/users/remove-balance',
      handler: 'auth.adminRemoveBalance',
      config: {
        auth: false,
      },
    },
    {
      method: 'POST',
      path: '/auth/admin/users/change-role',
      handler: 'auth.adminChangeRole',
      config: {
        auth: false,
      },
    },
    {
      method: 'POST',
      path: '/auth/admin/users/ban',
      handler: 'auth.adminBan',
      config: {
        auth: false,
      },
    },
    {
      method: 'POST',
      path: '/auth/admin/users/unban',
      handler: 'auth.adminUnban',
      config: {
        auth: false,
      },
    },
    {
      method: 'POST',
      path: '/auth/admin/users/set-page-user',
      handler: 'auth.adminSetPageUser',
      config: {
        auth: false,
      },
    },
  ],
};
