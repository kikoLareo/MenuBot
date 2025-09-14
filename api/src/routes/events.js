import fs from 'node:fs/promises';
import path from 'node:path';
const eventSchema = JSON.parse(await fs.readFile(new URL('../schemas/event.json', import.meta.url), 'utf8'));

async function appendEvent(event) {
  const dir = path.resolve(process.cwd(), '..', 'data', 'events');
  const file = path.join(dir, `${event.restaurantId}.jsonl`);
  await fs.mkdir(dir, { recursive: true });
  const line = JSON.stringify(event) + '\n';
  await fs.appendFile(file, line, 'utf8');
}

export default async function eventsRoutes(fastify) {
  fastify.post('/events', { schema: { body: eventSchema } }, async (request, reply) => {
    const event = request.body;
    try { await appendEvent(event); } catch (e) { fastify.log.error({ e }, 'event append failed'); }
    return reply.code(202).send({ ok: true });
  });
}
