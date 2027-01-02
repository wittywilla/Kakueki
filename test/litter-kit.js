// A server of our own with one new learner signed in, for litter.test.js.
import { createHash } from 'node:crypto'; import { mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { createApp } from '../server/index.js';
export async function start() {
  const K = s => createHash('sha256').update(s).digest('hex'), dir = mkdtempSync(join(tmpdir(), 'kk-litter-')), app = createApp({ dataDir: dir, allowSignup: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); let cookie = '';
  const raw = async (path, body) => { const r = await fetch(`http://127.0.0.1:${app.server.address().port}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify(body) }); cookie = r.headers.get('set-cookie')?.split(';')[0] || cookie; return r; };
  const post = async (...a) => { const r = await raw(...a), d = await r.json(); if (!r.ok) throw new Error(JSON.stringify(d)); return d; };
  await post('signup', { name: 'Litter', salt: K('s').slice(0, 32), key: K('k'), recovery: K('r') });
  return { raw, post, stop: async () => { app.server.close(); app.server.closeAllConnections(); try { app.db.close(); } catch { /* already closed */ } rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } };
}
