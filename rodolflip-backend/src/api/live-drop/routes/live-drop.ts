import { factories } from '@strapi/strapi';

/** Core CRUD disabled; public API uses 01-custom-live-drop routes only. */
export default factories.createCoreRouter('api::live-drop.live-drop', {
  only: [],
});
