import crypto from 'node:crypto';

let OpenAIClient = null;
try {
  // Lazy import only if used; keep optional
  OpenAIClient = (await import('openai')).default; // optional dependency, not installed by default
} catch {}

export function getEmbeddingDim() {
  const dim = Number(process.env.EMBEDDINGS_DIM || 128);
  return dim > 0 ? dim : 128;
}

export async function embedText(text) {
  const provider = (process.env.EMBEDDINGS_PROVIDER || 'stub').toLowerCase();
  if (provider === 'openai' && process.env.OPENAI_API_KEY && OpenAIClient) {
    const client = new OpenAIClient({ apiKey: process.env.OPENAI_API_KEY });
    const model = process.env.EMBEDDINGS_MODEL || 'text-embedding-3-small';
    const res = await client.embeddings.create({ model, input: text });
    return res.data[0].embedding;
  }
  // Deterministic stub embedding using hashing (for local/dev without network)
  const dim = getEmbeddingDim();
  const out = new Array(dim).fill(0);
  const str = String(text || '');
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    const idx = (code + i) % dim;
    out[idx] = (out[idx] + (code % 31)) % 1000;
  }
  // normalize
  const norm = Math.sqrt(out.reduce((a, b) => a + b * b, 0)) || 1;
  return out.map(v => v / norm);
}

