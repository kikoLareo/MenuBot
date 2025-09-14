#!/usr/bin/env node
import dotenv from 'dotenv';
dotenv.config();

import { indexMenuToQdrant } from '../src/gateway/indexer.js';

async function main(){
  const restaurantId = process.argv[2];
  if (!restaurantId) {
    console.error('Usage: npm run index:menu -- <restaurantId>');
    process.exit(2);
  }
  const res = await indexMenuToQdrant(restaurantId);
  console.log(`Indexed ${res.count} items into ${res.collection}`);
}

main().catch((e)=>{ console.error(e); process.exit(1); });
