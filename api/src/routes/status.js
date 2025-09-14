import { createCache } from '../lib/cache.js';

let QdrantClient = null;
try {
  QdrantClient = (await import('@qdrant/js-client-rest')).QdrantClient;
} catch {}

export default async function statusRoutes(fastify) {
  fastify.get('/status/health', async (_req, reply) => {
    return reply.send({ ok: true });
  });

  fastify.get('/status/ready', async (_req, reply) => {
    // Cache check: set/get a temp key (works for memory or redis)
    const key = 'readycheck:' + Math.random().toString(36).slice(2);
    let cacheOk = true;
    try {
      await fastify.cache.set(key, { t: Date.now() }, 1);
      const v = await fastify.cache.get(key);
      cacheOk = !!v;
    } catch {
      cacheOk = false;
    }

    // Qdrant check if configured
    let rag = 'disabled';
    if (process.env.QDRANT_URL && QdrantClient) {
      try {
        const client = new QdrantClient({ url: process.env.QDRANT_URL, apiKey: process.env.QDRANT_API_KEY || undefined });
        // Light check: list collections
        await client.getCollections();
        rag = 'ok';
      } catch {
        rag = 'error';
      }
    }

    const ready = cacheOk && (rag === 'ok' || rag === 'disabled');
    const status = ready ? 200 : 503;
    return reply.code(status).send({ cache: cacheOk ? 'ok' : 'error', rag, ok: ready });
  });
}

