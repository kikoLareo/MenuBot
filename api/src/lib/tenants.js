import fs from 'node:fs/promises';
import path from 'node:path';

let tenants = [];

export async function loadTenants() {
  const file = path.resolve(process.cwd(), 'src', 'config', 'tenants.json');
  try {
    const txt = await fs.readFile(file, 'utf8');
    tenants = JSON.parse(txt);
  } catch (e) {
    tenants = [];
  }
  return tenants;
}

export function getTenant(restaurantId) {
  return tenants.find(t => t.restaurantId === restaurantId) || null;
}

export function allAllowedOrigins() {
  const set = new Set();
  for (const t of tenants) {
    for (const o of (t.allowedOrigins || [])) set.add(o);
  }
  // Merge with env allowlist if provided
  for (const o of (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)) set.add(o);
  return Array.from(set);
}

