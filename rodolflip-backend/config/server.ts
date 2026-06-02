import type { Core } from '@strapi/strapi';

import cronTasks from './cron-tasks';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Server => {
  const publicBackendUrl = env('PUBLIC_BACKEND_URL', '');
  const proxyKoa =
    env.bool('PROXY_KOA', false) || env('NODE_ENV', 'development') === 'production';

  return {
    host: env('HOST', '0.0.0.0'),
    port: env.int('PORT', 1337),
    url: publicBackendUrl || undefined,
    proxy: proxyKoa ? { koa: true } : undefined,
    app: {
      keys: env.array('APP_KEYS'),
    },
    cron: {
      enabled: true,
      tasks: cronTasks,
    },
  };
};

export default config;
