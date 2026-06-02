import { factories } from '@strapi/strapi';

/** Core CRUD disabled; public API uses 01-custom-site-config routes only. */
export default factories.createCoreRouter('api::site-config.site-config', {
  only: [],
});
