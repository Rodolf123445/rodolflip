import type { Core } from '@strapi/strapi';

const frontendOrigins = (process.env.FRONTEND_URLS ||
  process.env.FRONTEND_URL ||
  'http://localhost:8081,http://localhost:8080')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const config: Core.Config.Middlewares = [
  'strapi::logger',
  'strapi::errors',
  'strapi::security',
  {
    name: 'strapi::cors',
    config: {
      origin: frontendOrigins,
      credentials: true,
    },
  },
  'strapi::poweredBy',
  'strapi::query',
  {
    name: 'global::stripe-webhook-raw-body',
    config: {},
  },
  'strapi::body',
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];

export default config;
