// Plays one example from syncing.json on this server.
import { createHash } from 'node:crypto'; import { createApp } from '../server/index.js';
const K = s => createHash('sha256').update(s).digest('hex'), FILE = { app: 'Kakueki', format: 1, settings: {}, cards: [], reviews: [], journeys: [], exams: [], scenes: {}, writing: [], wallet: [] };
export async function runExample({ now, mine, send }) {
  const real = Date.now, app = createApp({ dataDir: ':memory:' }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); let cookie = ''; Date.now = () => now;
  try {
    const ask = async (p, b) => { const r = await fetch(`http://127.0.0.1:${app.server.address().port}/api/${p}`, { method: b ? 'POST' : 'GET', headers: { cookie, 'content-type': 'application/json' }, body: b && JSON.stringify(b) }), c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; const d = await r.json(); if (!r.ok) throw new Error(d.error); return d; };
    await ask('signup', { name: 'A', salt: K('s').slice(0, 32), key: K('k'), recovery: K('r') }); if (mine) await ask('join', { id: 'example-1', how: 'combine', file: JSON.stringify({ ...FILE, ...mine }) }); const { copy } = await ask('join'), refused = []; for (const s of send) refused.push(...(await ask('sync', { now, ...s, copy, pull: null })).refused);
    const e = await ask('export'), { course, courseAsked, ...settings } = e.settings, rows = { settings, cards: e.cards, reviews: e.reviews, journeys: e.journeys, scenes: e.scenes, wallet: e.wallet }, same = mine?.reviews ? { reviews: undefined, count: e.reviews.length } : {};
    return { refused, rows: JSON.parse(JSON.stringify({ ...rows, ...same })) };
  } finally { Date.now = real; app.server.close(); app.server.closeAllConnections(); app.db.close(); }
}
