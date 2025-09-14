import { getItemById, priceWithModifiers } from '../lib/menuUtils.js';

export function allowlistItemIds(menu, ids) {
  const set = new Set();
  for (const section of menu.sections || []) {
    for (const it of section.items || []) set.add(it.id);
  }
  const invalid = ids.filter(id => !set.has(id));
  return { ok: invalid.length === 0, invalid };
}

export function crossCheckPrices(menu, suggestions) {
  const issues = [];
  for (const s of suggestions) {
    if (!s.itemId) continue;
    const found = getItemById(menu, s.itemId);
    if (!found) { issues.push({ itemId: s.itemId, type: 'not_found' }); continue; }
    const { item } = found;
    const expected = priceWithModifiers(item, s.modifiers);
    if (typeof s.price === 'number' && Number(s.price.toFixed(2)) !== Number(expected.toFixed(2))) {
      issues.push({ itemId: s.itemId, type: 'price_mismatch', expected, got: s.price });
    }
  }
  return { ok: issues.length === 0, issues };
}

