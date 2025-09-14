import { QdrantClient } from '@qdrant/js-client-rest';
import { loadMenu } from '../lib/menuLoader.js';
import { flattenItems } from '../lib/menuUtils.js';
import { embedText, getEmbeddingDim } from './embeddings.js';

export async function indexMenuToQdrant(restaurantId, { url = process.env.QDRANT_URL, apiKey = process.env.QDRANT_API_KEY, prefix = process.env.QDRANT_COLLECTION_PREFIX || 'menus_' } = {}) {
  if (!url) throw new Error('QDRANT_URL not set');
  const client = new QdrantClient({ url, apiKey });
  const collection = `${prefix}${restaurantId}`;
  const dim = getEmbeddingDim();
  try {
    const info = await client.getCollection(collection);
    if (!(info && info.result && info.result.config.params.vectors.size === dim)) {
      await client.deleteCollection(collection).catch(()=>{});
      await client.createCollection(collection, { vectors: { size: dim, distance: 'Cosine' } });
    }
  } catch {
    await client.createCollection(collection, { vectors: { size: dim, distance: 'Cosine' } });
  }

  const menu = await loadMenu(restaurantId);
  const items = flattenItems(menu);
  const points = [];
  for (const it of items) {
    const text = [ ...(it.name ? Object.values(it.name) : []), ...(it.desc ? Object.values(it.desc) : []), ...(it.tags || []) ].filter(Boolean).join(' \n ');
    const vector = await embedText(text);
    points.push({ id: it.id, vector, payload: { restaurantId, itemId: it.id, sectionId: it.sectionId } });
  }
  const batchSize = 128;
  for (let i=0;i<points.length;i+=batchSize){
    await client.upsert(collection, { points: points.slice(i,i+batchSize) });
  }
  return { collection, count: points.length };
}

