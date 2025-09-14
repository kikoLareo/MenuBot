import { loadMenu } from '../lib/menuLoader.js';
import { ragQuery } from '../gateway/rag.js';

export default async function ragRoutes(fastify) {
  fastify.post('/rag/search', async (request, reply) => {
    const { restaurantId, query, topK = 10 } = request.body || {};
    if (!restaurantId || !query) return reply.code(400).send({ error: 'missing_params' });
    let menu; try { menu = await loadMenu(restaurantId); } catch { return reply.code(404).send({ error: 'menu_not_found' }); }
    const res = await ragQuery({ menu, restaurantId, query, topK });
    return { results: res };
  });
}

