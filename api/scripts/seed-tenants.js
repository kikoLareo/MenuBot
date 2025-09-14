#!/usr/bin/env node
import dotenv from 'dotenv';
dotenv.config();

import fs from 'node:fs/promises';
import path from 'node:path';
import { indexMenuToQdrant } from '../src/gateway/indexer.js';

async function loadTenants(){
  const file = path.resolve(process.cwd(), 'src', 'config', 'tenants.json');
  return JSON.parse(await fs.readFile(file,'utf8'));
}

async function fileExists(p){ try{ await fs.access(p); return true; } catch{ return false; } }

async function main(){
  const tenants = await loadTenants();
  let ok = true;
  for (const t of tenants){
    const menuPath = path.resolve(process.cwd(), '..', 'data', 'menus', `${t.restaurantId}.json`);
    const present = await fileExists(menuPath);
    console.log(`Tenant ${t.restaurantId}: menu ${present? 'OK': 'MISSING'} -> ${menuPath}`);
    if (!present) { ok = false; continue; }
    if (process.env.QDRANT_URL && t.features?.rag){
      try {
        const res = await indexMenuToQdrant(t.restaurantId);
        console.log(`  RAG indexed ${res.count} items into ${res.collection}`);
      } catch (e) {
        console.error(`  RAG index failed:`, e.message);
        ok = false;
      }
    }
  }
  process.exit(ok?0:1);
}

main().catch((e)=>{ console.error(e); process.exit(1); });

