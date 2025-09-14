let memoryCache;
let RedisClient;

try {
  // Lazy import to allow running without ioredis installed
  RedisClient = (await import('ioredis')).default;
} catch {
  RedisClient = null;
}

export function createCache({ ttlSeconds = 45, redisUrl } = {}) {
  if (redisUrl && RedisClient) {
    const redis = new RedisClient(redisUrl);
    return {
      async get(key) {
        const val = await redis.get(key);
        return val ? JSON.parse(val) : null;
      },
      async set(key, value, ttl = ttlSeconds) {
        await redis.set(key, JSON.stringify(value), 'EX', ttl);
      },
      async del(key) {
        await redis.del(key);
      }
    };
  }
  // Fallback: in-memory TTL cache
  if (!memoryCache) memoryCache = new Map();
  return {
    async get(key) {
      const entry = memoryCache.get(key);
      if (!entry) return null;
      if (entry.expiresAt && entry.expiresAt < Date.now()) {
        memoryCache.delete(key);
        return null;
      }
      return entry.value;
    },
    async set(key, value, ttl = ttlSeconds) {
      memoryCache.set(key, { value, expiresAt: Date.now() + ttl * 1000 });
    },
    async del(key) {
      memoryCache.delete(key);
    }
  };
}

