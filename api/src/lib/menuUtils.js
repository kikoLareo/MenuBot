export function flattenItems(menu) {
  const out = [];
  for (const section of menu.sections || []) {
    for (const item of section.items || []) {
      out.push({ sectionId: section.id, sectionTitle: section.title, ...item });
    }
  }
  return out;
}

export function getItemById(menu, itemId) {
  for (const section of menu.sections || []) {
    for (const item of section.items || []) {
      if (item.id === itemId) return { item, section };
    }
  }
  return null;
}

export function isAvailable(item, at = new Date()) {
  if (!item?.availability) return true;
  const dayNames = ['sun','mon','tue','wed','thu','fri','sat'];
  const day = dayNames[at.getDay()];
  if (item.availability.days && !item.availability.days.includes(day)) return false;
  if (item.availability.hours && item.availability.hours.length) {
    const hh = at.getHours().toString().padStart(2,'0');
    const mm = at.getMinutes().toString().padStart(2,'0');
    const nowHM = `${hh}:${mm}`;
    let ok = false;
    for (const span of item.availability.hours) {
      const [from,to] = span.split('-');
      if (from <= nowHM && nowHM <= to) { ok = true; break; }
    }
    if (!ok) return false;
  }
  return true;
}

export function dietMatch(profile, item) {
  if (!profile) return { ok: true, reasons: [] };
  const reasons = [];
  const diet = profile.diet || [];
  // Basic checks: if vegan requested, item.diet.vegan must be true; vegetarian similar
  if (diet.includes('vegan') && !item?.diet?.vegan) reasons.push('not_vegan');
  if (diet.includes('vegetarian') && !item?.diet?.vegetarian) reasons.push('not_vegetarian');
  if (diet.includes('glutenFree') && !item?.diet?.glutenFree) reasons.push('not_gluten_free');
  const avoid = new Set((profile.allergensToAvoid || []).map(s => s.toLowerCase()));
  const itemAll = (item.allergens || []).map(s => s.toLowerCase());
  for (const a of itemAll) {
    if (avoid.has(a)) { reasons.push(`has_allergen:${a}`); }
  }
  return { ok: reasons.length === 0, reasons };
}

export function priceWithModifiers(item, modifiers) {
  if (!modifiers || !modifiers.length) return item.price;
  const map = new Map((item.modifiers || []).map(m => [m.id, m]));
  let extra = 0;
  for (const id of modifiers) {
    const m = map.get(id);
    if (m?.price) extra += Number(m.price) || 0;
  }
  return item.price + extra;
}

