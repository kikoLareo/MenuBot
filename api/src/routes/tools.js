import fs from 'node:fs/promises';
const searchMenuSchema = JSON.parse(await fs.readFile(new URL('../schemas/search_menu.json', import.meta.url), 'utf8'));
const checkDietSchema = JSON.parse(await fs.readFile(new URL('../schemas/check_diet.json', import.meta.url), 'utf8'));
const getSpecialsSchema = JSON.parse(await fs.readFile(new URL('../schemas/get_specials.json', import.meta.url), 'utf8'));
import { loadMenu } from '../lib/menuLoader.js';
import { flattenItems, dietMatch, isAvailable } from '../lib/menuUtils.js';

function textIncludes(obj, q) {
  if (!q) return 0;
  const s = q.toLowerCase();
  const fields = [];
  if (obj.name) fields.push(...Object.values(obj.name));
  if (obj.desc) fields.push(...Object.values(obj.desc));
  let score = 0;
  for (const f of fields) {
    if (typeof f === 'string') {
      const t = f.toLowerCase();
      if (t.includes(s)) score = Math.max(score, 1);
    }
  }
  return score; // 0 or 1 simplistic
}

function matchSpiciness(item, level) {
  if (!level) return true;
  const tags = item.tags || [];
  if (level === 'none') return !tags.some(t => t.startsWith('picante'));
  if (level === 'mild') return tags.includes('picante_suave');
  if (level === 'medium') return tags.includes('picante_medio');
  if (level === 'hot') return tags.includes('picante_alto');
  return true;
}

function matchCourse(sectionId, item, course) {
  if (!course) return true;
  const s = (sectionId || '').toLowerCase();
  if (course === 'starter') return s.includes('starter') || s.includes('entrante');
  if (course === 'main') return s.includes('main') || s.includes('principal');
  if (course === 'dessert') return s.includes('dessert') || s.includes('postre');
  if (course === 'drink') return s.includes('drink') || s.includes('bebida');
  return true;
}

export default async function toolsRoutes(fastify) {
  // search_menu
  fastify.post('/tools/search_menu', { schema: { body: searchMenuSchema } }, async (request, reply) => {
    const { restaurantId, query, partySize, filters = {} } = request.body;
    let menu; try { menu = await loadMenu(restaurantId); } catch { return reply.code(404).send({ error: 'menu_not_found' }); }
    const at = new Date();
    const items = flattenItems(menu);
    const results = [];
    for (const it of items) {
      if (!isAvailable(it, at) && filters.availabilityAt) continue; // only enforce if provided
      if (!matchSpiciness(it, filters.spiciness)) continue;
      if (!matchCourse(it.sectionId, it, filters.course)) continue;
      const dm = dietMatch({ diet: filters.diet, allergensToAvoid: filters.allergensToAvoid }, it);
      if (!dm.ok) continue;
      if (filters.budgetPerPerson && it.price > filters.budgetPerPerson) continue;
      const score = textIncludes(it, query) + (dm.ok ? 0.2 : 0) + (isAvailable(it, at) ? 0.1 : 0);
      results.push({ itemId: it.id, sectionId: it.sectionId, price: it.price, score: Number(score.toFixed(2)) });
    }
    results.sort((a,b) => b.score - a.score || a.price - b.price);
    return { partySize, filters, results: results.slice(0, 8) };
  });

  // check_diet
  fastify.post('/tools/check_diet', { schema: { body: checkDietSchema } }, async (request, reply) => {
    const { restaurantId, profile, items } = request.body;
    let menu; try { menu = await loadMenu(restaurantId); } catch { return reply.code(404).send({ error: 'menu_not_found' }); }
    const m = new Map();
    for (const section of menu.sections || []) {
      for (const it of section.items || []) m.set(it.id, it);
    }
    const results = [];
    for (const id of items) {
      const it = m.get(id);
      if (!it) { results.push({ itemId: id, ok: false, reasons: ['not_found'] }); continue; }
      const dm = dietMatch(profile, it);
      results.push({ itemId: id, ok: dm.ok, reasons: dm.reasons });
    }
    return { results };
  });

  // get_specials
  fastify.post('/tools/get_specials', { schema: { body: getSpecialsSchema } }, async (request, reply) => {
    const { restaurantId, at: atStr } = request.body;
    let menu; try { menu = await loadMenu(restaurantId); } catch { return reply.code(404).send({ error: 'menu_not_found' }); }
    const at = atStr ? new Date(atStr) : new Date();
    const dayNames = ['sun','mon','tue','wed','thu','fri','sat'];
    const day = dayNames[at.getDay()];
    const specials = (menu.specials || []).filter(s => !s.days || s.days.includes(day));
    return { specials };
  });
}
