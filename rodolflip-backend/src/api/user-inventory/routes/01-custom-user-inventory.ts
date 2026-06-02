export default {
  routes: [
    {
      method: 'GET',
      path: '/inventory/me',
      handler: 'user-inventory.myInventory',
      config: {
        auth: false,
        policies: [],
      },
    },
    {
      method: 'GET',
      path: '/users/me/inventory',
      handler: 'user-inventory.myInventory',
      config: {
        auth: false,
        policies: [],
      },
    },
    {
      method: 'POST',
      path: '/users/me/inventory/buy',
      handler: 'user-inventory.buy',
      config: {
        auth: false,
        policies: [],
      },
    },
    {
      method: 'POST',
      path: '/shop/buy',
      handler: 'user-inventory.buy',
      config: {
        auth: false,
        policies: [],
      },
    },
    {
      method: 'POST',
      path: '/inventory/sell',
      handler: 'user-inventory.sell',
      config: {
        auth: false,
        policies: [],
      },
    },
    {
      method: 'POST',
      path: '/users/me/inventory/:id/sell',
      handler: 'user-inventory.sell',
      config: {
        auth: false,
        policies: [],
      },
    },
    {
      method: 'GET',
      path: '/users/me/upgrades',
      handler: 'user-inventory.myUpgrades',
      config: {
        auth: false,
        policies: [],
      },
    },
  ],
};
