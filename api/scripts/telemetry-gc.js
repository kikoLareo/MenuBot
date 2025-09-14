#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const DAYS = Number(process.env.TELEMETRY_RETENTION_DAYS || process.argv[2] || 30);
const root = path.resolve(process.cwd(), '..', 'data', 'events');

async function fileExists(p) { try { await fs.access(p); return true; } catch { return false; } }

function isFresh(ts) {
  const t = Date.parse(ts);
  if (Number.isNaN(t)) return false;
  const cutoff = Date.now() - DAYS * 24 * 60 * 60 * 1000;
  return t >= cutoff;
}

async function gcFile(file) {
  const tmp = file + '.tmp';
  const content = await fs.readFile(file, 'utf8');
  const lines = content.split('\n');
  const kept = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const evt = JSON.parse(line);
      if (isFresh(evt.ts)) kept.push(JSON.stringify(evt));
    } catch { /* drop malformed */ }
  }
  await fs.writeFile(tmp, kept.join('\n') + (kept.length ? '\n' : ''), 'utf8');
  await fs.rename(tmp, file);
  return { file, before: lines.filter(Boolean).length, after: kept.length };
}

async function main() {
  if (!(await fileExists(root))) {
    console.log('No events directory:', root);
    return;
  }
  const entries = await fs.readdir(root);
  const results = [];
  for (const name of entries) {
    if (!name.endsWith('.jsonl')) continue;
    const file = path.join(root, name);
    const stat = await fs.stat(file);
    if (!stat.isFile()) continue;
    const res = await gcFile(file);
    results.push(res);
  }
  for (const r of results) {
    console.log(`${r.file}: ${r.before} -> ${r.after} events (kept last ${DAYS} days)`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

