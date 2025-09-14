import { loadMenu } from '../lib/menuLoader.js';
import { ragQuery } from '../gateway/rag.js';
import { allowlistItemIds, crossCheckPrices } from '../gateway/guardrails.js';
import { dietMatch, isAvailable, getItemById } from '../lib/menuUtils.js';
import fs from 'node:fs/promises';
const gatewaySuggestSchema = JSON.parse(await fs.readFile(new URL('../schemas/gateway_suggest.json', import.meta.url), 'utf8'));

export default async function gatewayRoutes(fastify) {
  // Suggest combos/options from current state with guardrails
  fastify.post('/gateway/suggest', { schema: { body: gatewaySuggestSchema } }, async (request, reply) => {
    const { restaurantId, query, partySize, shareStyle, budgetPerPerson, profile } = request.body || {};
    if (!restaurantId) return reply.code(400).send({ error: 'missing_restaurantId' });
    let menu; try { menu = await loadMenu(restaurantId); } catch { return reply.code(404).send({ error: 'menu_not_found' }); }

    // RAG candidates
    const rag = await ragQuery({ menu, restaurantId, query, topK: 20 });
    const ids = rag.map(r => r.itemId);

    // Guardrail 1: allowlist ids
    const allow = allowlistItemIds(menu, ids);
    if (!allow.ok) {
      // Drop invalid
      for (const bad of allow.invalid) {
        const i = ids.indexOf(bad);
        if (i >= 0) ids.splice(i, 1);
      }
    }

    const at = new Date();
    const suggestions = [];
    for (const id of ids) {
      const found = getItemById(menu, id); if (!found) continue;
      const { item, section } = found;
      // Availability filter
      if (!isAvailable(item, at)) continue;
      // Diet/allergens filter
      const dm = dietMatch(profile || {}, item);
      if (!dm.ok) continue;
      // Budget per person rough filter
      if (budgetPerPerson && item.price > budgetPerPerson * (shareStyle === 'to_share' ? 1.2 : 1)) continue;
      suggestions.push({ itemId: item.id, sectionId: section.id, price: item.price });
      if (suggestions.length >= 10) break;
    }

    // Guardrail 2: price cross-check (defensive)
    const priceCheck = crossCheckPrices(menu, suggestions);
    if (!priceCheck.ok) {
      // Adjust prices to expected
      for (const issue of priceCheck.issues) {
        if (issue.type === 'price_mismatch') {
          const s = suggestions.find(x => x.itemId === issue.itemId);
          if (s) s.price = issue.expected;
        }
      }
    }

    // Simple bundling logic: choose 3–5 items based on shareStyle/partySize
    let pick = 4;
    if (shareStyle === 'individual' && partySize) pick = Math.min(5, partySize);
    const picked = suggestions.slice(0, Math.max(3, Math.min(pick, suggestions.length)));
    const estimatedTotal = picked.reduce((a, s) => a + s.price, 0);

    return {
      restaurantId,
      query,
      items: picked,
      meta: {
        partySize, shareStyle, budgetPerPerson,
        estimatedTotal: Number(estimatedTotal.toFixed(2)),
        allowlistOk: allow.ok,
        priceCheckOk: priceCheck.ok
      }
    };
  });
}
