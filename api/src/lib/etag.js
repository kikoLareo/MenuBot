import crypto from 'node:crypto';

export function computeETag(body) {
  const str = typeof body === 'string' ? body : JSON.stringify(body);
  const hash = crypto.createHash('sha1').update(str).digest('hex');
  return `W/"${hash}"`;
}

