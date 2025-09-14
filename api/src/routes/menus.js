import { loadMenu } from '../lib/menuLoader.js';
import { computeETag } from '../lib/etag.js';

export default async function menusRoutes(fastify) {
  const ttl = Number(process.env.CACHE_TTL_SECONDS || 45);
  const cache = fastify.cache;

  fastify.get('/menus/:restaurantId', async (request, reply) => {
    const { restaurantId } = request.params;
    const locale = request.query?.locale;
    const cacheKey = `menu:${restaurantId}`;

    // Try cache first
    const cached = await cache.get(cacheKey);
    if (cached) {
      const etag = cached.etag;
      if (request.headers['if-none-match'] === etag) {
        return reply.code(304).send();
      }
      reply.header('ETag', etag);
      reply.header('Cache-Control', 'private, max-age=30');
      return cached.body; // Already localized if needed in future
    }

    // Load menu from storage
    let menu;
    try {
      menu = await loadMenu(restaurantId);
    } catch (err) {
      fastify.log.warn({ err, restaurantId }, 'menu load failed');
      return reply.code(404).send({ error: 'menu_not_found' });
    }

    // Future: apply locale filtering if needed (we return full object now)
    const body = menu;
    const etag = computeETag(body);

    if (request.headers['if-none-match'] === etag) {
      return reply.code(304).send();
    }

    await cache.set(cacheKey, { body, etag }, ttl);

    reply.header('ETag', etag);
    reply.header('Cache-Control', 'private, max-age=30');
    return body;
  });
}

