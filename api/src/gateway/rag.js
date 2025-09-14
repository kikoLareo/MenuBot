import { flattenItems } from '../lib/menuUtils.js';
import { embedText, getEmbeddingDim } from './embeddings.js';

let QdrantClient = null;
try {
  QdrantClient = (await import('@qdrant/js-client-rest')).QdrantClient;
} catch {}

function basicSearch(menu, query, k = 10) {
  const q = (query || '').trim().toLowerCase();
  const items = flattenItems(menu);
  if (!q) return items.slice(0, k).map(it => ({ itemId: it.id, score: 0.5 }));
  const scored = items.map(it => {
    const fields = [
      ...(it.name ? Object.values(it.name) : []),
      ...(it.desc ? Object.values(it.desc) : [])
    ].filter(Boolean).map(String);
    const hit = fields.some(t => t.toLowerCase().includes(q));
    return { itemId: it.id, score: hit ? 1 : 0 };
  }).filter(x => x.score > 0);
  scored.sort((a,b) => b.score - a.score);
  return scored.slice(0, k);
}

export async function ragQuery({ menu, restaurantId, query, topK = 10 }) {
  const url = process.env.QDRANT_URL;
  if (url && QdrantClient) {
    const client = new QdrantClient({ url, apiKey: process.env.QDRANT_API_KEY || undefined });
    const prefix = process.env.QDRANT_COLLECTION_PREFIX || 'menus_';
    const collection = `${prefix}${restaurantId}`;
    try {
      const vector = await embedText(query || '');
      const resp = await client.search(collection, {
        vector,
        limit: topK,
        with_payload: true
      });
      return (resp || []).map(p => ({ itemId: p.payload.itemId, score: p.score }));
    } catch (e) {
      // Fall back to basic search
      return basicSearch(menu, query, topK);
    }
  }
  // Fallback
  return basicSearch(menu, query, topK);
}
