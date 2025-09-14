import fs from 'node:fs/promises';
const buildOrderSchema = JSON.parse(
  await fs.readFile(new URL('../schemas/build_order.json', import.meta.url), 'utf8')
);
import { loadMenu } from '../lib/menuLoader.js';
import { getItemById, priceWithModifiers, isAvailable, dietMatch } from '../lib/menuUtils.js';

export default async function ordersRoutes(fastify) {
  fastify.post('/orders', {
    schema: { body: buildOrderSchema }
  }, async (request, reply) => {
    const input = request.body;
    const { restaurantId } = input;
    let menu;
    try { menu = await loadMenu(restaurantId); } catch { return reply.code(404).send({ error: 'menu_not_found' }); }

    const now = new Date();
    const issues = [];
    let subtotal = 0;
    for (const line of input.lines || []) {
      const found = getItemById(menu, line.itemId);
      if (!found) { issues.push({ itemId: line.itemId, type: 'not_found' }); continue; }
      const { item } = found;
      if (item.stock?.status === 'out_of_stock') {
        issues.push({ itemId: item.id, type: 'out_of_stock' });
      }
      if (!isAvailable(item, now)) {
        issues.push({ itemId: item.id, type: 'not_available_now' });
      }
      if (input.constraints) {
        const dm = dietMatch({ diet: input.constraints.diet, allergensToAvoid: input.constraints.allergensToAvoid }, item);
        if (!dm.ok) issues.push({ itemId: item.id, type: 'diet_violation', reasons: dm.reasons });
      }
      const unit = priceWithModifiers(item, line.modifiers);
      subtotal += unit * Number(line.quantity || 0);
    }

    if (issues.some(i => i.type === 'out_of_stock')) {
      return reply.code(409).send({ error: 'out_of_stock', issues });
    }

    // Fees
    let fees = 0;
    for (const fee of menu.service?.fees || []) {
      fees += Number(fee.amount || 0);
    }
    const taxIncluded = !!menu.service?.taxIncluded;
    const taxes = 0; // Assumed included or 0 for MVP
    const total = Number((subtotal + fees + (taxIncluded ? 0 : taxes)).toFixed(2));

    const budgetExceeded = input.constraints?.maxBudgetTotal && total > input.constraints.maxBudgetTotal;

    return {
      currency: menu.currency || 'EUR',
      subtotal: Number(subtotal.toFixed(2)),
      fees: Number(fees.toFixed(2)),
      taxes,
      total,
      taxIncluded,
      issues,
      budgetExceeded: !!budgetExceeded,
      status: 'calculated'
    };
  });
}
