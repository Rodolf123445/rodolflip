import { factories } from '@strapi/strapi';

/** Core CRUD disabled; public API uses 01-custom-site-stat routes only. */
export default factories.createCoreRouter('api::site-stat.site-stat', {
  only: [],
});
