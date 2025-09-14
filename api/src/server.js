import Fastify from 'fastify';
import dotenv from 'dotenv';

import menusRoutes from './routes/menus.js';
import eventsRoutes from './routes/events.js';
import ordersRoutes from './routes/orders.js';
import adminRoutes from './routes/admin.js';
import toolsRoutes from './routes/tools.js';
import gatewayRoutes from './routes/gateway.js';
import ragRoutes from './routes/rag.js';
import statusRoutes from './routes/status.js';
import { createCache } from './lib/cache.js';
import { loadTenants, allAllowedOrigins, getTenant } from './lib/tenants.js';

dotenv.config();

const app = Fastify({ logger: true });

await loadTenants();

// Basic CORS (restrictive): simple manual check
let allowedOrigins = allAllowedOrigins();
app.addHook('onRequest', async (req, reply) => {
  const origin = req.headers.origin;
  if (origin) {
    if (!allowedOrigins.length) { allowedOrigins = allAllowedOrigins(); }
    if (allowedOrigins.includes(origin)) {
      reply.header('Access-Control-Allow-Origin', origin);
      reply.header('Vary', 'Origin');
      reply.header('Access-Control-Allow-Credentials', 'true');
      reply.header('Access-Control-Allow-Headers', 'Content-Type, If-None-Match');
      reply.header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    } else {
      // Block disallowed origins in non-OPTIONS requests
      if (req.method !== 'OPTIONS') {
        reply.code(403).send({ error: 'origin_not_allowed' });
      }
    }
  }
});

app.options('/*', async (req, reply) => {
  reply.code(204).send();
});

// Rate limit per tenant with fallback to IP
const DEFAULT_MAX = Number(process.env.RATE_LIMIT_MAX || 60);
const DEFAULT_WINDOW = Number(process.env.RATE_LIMIT_TIME_WINDOW || 60000);
const buckets = new Map(); // key -> {count, resetAt}

function extractRestaurantId(req) {
  if (req.params && req.params.restaurantId) return req.params.restaurantId;
  const b = req.body;
  if (b && typeof b === 'object') {
    if (b.restaurantId) return b.restaurantId;
    if (Array.isArray(b) && b[0]?.restaurantId) return b[0].restaurantId;
  }
  return null;
}

app.addHook('preHandler', async (req, reply) => {
  const now = Date.now();
  const rid = extractRestaurantId(req);
  const tenant = rid ? getTenant(rid) : null;
  const key = rid ? `rid:${rid}` : `ip:${req.ip}`;
  const max = tenant?.rateLimit?.max ?? DEFAULT_MAX;
  const windowMs = tenant?.rateLimit?.window ?? DEFAULT_WINDOW;
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > max) {
    reply.code(429).send({ error: 'rate_limited' });
  }
});

// Cache decorator
app.decorate('cache', createCache({ ttlSeconds: Number(process.env.CACHE_TTL_SECONDS || 45), redisUrl: process.env.REDIS_URL }));

// Routes
await app.register(menusRoutes);
await app.register(eventsRoutes);
await app.register(ordersRoutes);
await app.register(adminRoutes);
await app.register(toolsRoutes);
await app.register(gatewayRoutes);
await app.register(ragRoutes);
await app.register(statusRoutes);

const port = Number(process.env.PORT || 3000);
app.listen({ port, host: '0.0.0.0' }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
