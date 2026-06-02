import type { Core } from '@strapi/strapi';
import { Readable } from 'node:stream';

const STRIPE_WEBHOOK_PATH = '/api/webhooks/stripe';

async function readRawBody(req: import('http').IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export default (_config: unknown, { strapi }: { strapi: Core.Strapi }) => {
  strapi.log.info('[payments] Stripe webhook raw-body middleware registered');
  return async (ctx: { path: string; method: string; req: import('http').IncomingMessage; state: Record<string, unknown> }, next: () => Promise<void>) => {
    if (ctx.path === STRIPE_WEBHOOK_PATH && ctx.method === 'POST') {
      const raw = await readRawBody(ctx.req);
      ctx.state.rawBody = raw;
      // Prevent strapi::body from re-reading an empty stream
      const replay = Readable.from(raw);
      Object.assign(ctx.req, replay);
    }
    await next();
  };
};
