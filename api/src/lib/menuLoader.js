import fs from 'node:fs/promises';
import path from 'node:path';

const DATA_ROOT = path.resolve(process.cwd(), '..', 'data', 'menus');

export async function loadMenu(restaurantId) {
  const file = path.join(DATA_ROOT, `${restaurantId}.json`);
  const content = await fs.readFile(file, 'utf8');
  return JSON.parse(content);
}

