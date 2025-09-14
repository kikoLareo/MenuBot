import { getTenant } from '../lib/tenants.js';

export default async function adminRoutes(fastify) {
  // View tenant (without secrets). Protected with same Bearer.
  fastify.get('/tenants/:restaurantId', async (request, reply) => {
    const { restaurantId } = request.params;
    const auth = request.headers['authorization'] || '';
    const tenant = getTenant(restaurantId);
    if (!tenant) return reply.code(404).send({ error: 'tenant_not_found' });
    const expected = `Bearer ${tenant.invalidateKey}`;
    if (auth !== expected) return reply.code(401).send({ error: 'unauthorized' });
    const { invalidateKey, ...safe } = tenant;
    return { tenant: { ...safe, hasInvalidateKey: !!invalidateKey } };
  });

  fastify.post('/invalidate/:restaurantId', async (request, reply) => {
    const { restaurantId } = request.params;
    const auth = request.headers['authorization'] || '';
    const tenant = getTenant(restaurantId);
    if (!tenant) return reply.code(404).send({ error: 'tenant_not_found' });
    const expected = `Bearer ${tenant.invalidateKey}`;
    if (auth !== expected) return reply.code(401).send({ error: 'unauthorized' });
    await fastify.cache.del(`menu:${restaurantId}`);
    return { ok: true };
  });
}
