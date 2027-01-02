// Watched marks: what the server keeps, what a device does without a connection, and what's offered next.
import './lesson-kit.js';
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
const kept = new Map(); globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: k => kept.delete(k) }; globalThis.dispatchEvent ??= () => true;
const { S } = await import('../client/core.js'), W = await import('../client/watched.js'), shelf = await import('../client/anime-shelf.js'), { ANIME } = await import('../client/anime-list.js'), { ORDER, WATCH } = await import('../client/anime-order.js'), { rowOf, placeOf } = await import('../client/watched-rules.js'), { createApp } = await import('../server/index.js');
const K = s => createHash('sha256').update(s).digest('hex'), nap = () => new Promise(r => setTimeout(r, 30)), quiet = async d => { for (let was = -1; was !== d.sent + d.back;) { was = d.sent + d.back; await nap(); } for (let i = 0; i < 400 && d.sent !== d.back; i++) await nap(); } /* until every request has its answer, however slow the computer is */, spot = { s: 2, i: 1, far: 2, pct: 40, answers: { 0: true } };
// A server, and devices that each have their own storage and can lose their connection. The page's code runs for one of them at a time.
async function home(t) {
  const { server, db } = createApp({ dataDir: ':memory:', allowSignup: true }); await new Promise(r => server.listen(0, '127.0.0.1', r)); t.after(() => { server.close(); server.closeAllConnections(); db.close(); globalThis.fetch = real; });
  const base = `http://127.0.0.1:${server.address().port}`, real = globalThis.fetch, ask = (p, b, Cookie) => real(base + p, { method: b ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Origin: base, Cookie: Cookie || '' }, ...(b && { body: JSON.stringify(b) }) });
  const person = async name => (await ask('/api/signup', { name, salt: K(name).slice(0, 32), key: K(name + 'k'), recovery: K(name + 'r') })).headers.get('set-cookie').split(';')[0];
  const device = (name, cookie) => { const d = { disk: new Map(), off: false, sent: 0, back: 0, ask: (p, b) => ask(p, b, cookie), async use(load = true) { kept.clear(); for (const [k, v] of d.disk) kept.set(k, v); globalThis.fetch = async (p, o) => { if (d.off) throw new TypeError('offline'); d.sent++; try { return await ask(p, o?.body && JSON.parse(o.body), cookie); } finally { d.back++; } }; if (load && !d.off) d.state = await (await d.ask('/api/state')).json(); S.data = structuredClone(d.state); S.user = { name }; }, async leave() { await quiet(d); await nap(); d.disk = new Map(kept); } }; return d; };
  return { person, device, db };
}
test('only sound rows are kept', () => {
  assert.deepEqual(rowOf({ id: 'a-1', what: 'seen', v: true, ts: 99 }, 50), { id: 'a-1', what: 'seen', v: true, ts: 50 }); assert.deepEqual(placeOf({ ...spot, extra: 1, name: 'x'.repeat(200) }), { ...spot, name: 'x'.repeat(120) });
  for (const r of [null, {}, { id: 'A b', what: 'seen', v: true, ts: 1 }, { id: 'a', what: 'seen', v: 1, ts: 1 }, { id: 'a', what: 'else', v: true, ts: 1 }, { id: 'a', what: 'place', v: { s: -1 }, ts: 1 }, { id: 'a', what: 'place', v: undefined, ts: 1 }, { id: 'a', what: 'seen', v: true }]) assert.equal(rowOf(r, 9), null, JSON.stringify(r));
});
test('marks belong to the account, and never touch points, stamps or answers', async t => {
  const { person, device } = await home(t), mina = await person('Mina'), ken = await person('Ken'), a = device('Mina', mina), b = device('Mina', mina), k = device('Ken', ken); await a.ask('/api/scenes', { id: 'a-n5-1', ending: 'good' });
  await a.use(); const before = a.state; assert.equal(W.stateOf('a-n5-1'), 'watched', 'an ending already counts'); assert.equal(W.stateOf('a-n4-1'), 'new'); W.mark(['a-n5-1'], false); W.mark(['a-n4-1', 'a-n3-1'], true); assert.equal(W.stateOf('a-n5-1'), 'new'); assert.equal(W.stateOf('a-n4-1'), 'watched'); await a.leave();
  await b.use(); assert.deepEqual(['a-n5-1', 'a-n4-1', 'a-n3-1'].map(W.stateOf), ['new', 'watched', 'watched']); assert.deepEqual([b.state.wallet, b.state.scenes, b.state.cards], [before.wallet, before.scenes, before.cards]); await b.leave();
  await k.use(); assert.equal(W.stateOf('a-n4-1'), 'new', 'somebody else\'s account'); await k.leave(); const x = await (await a.ask('/api/export')).json(); assert.equal(x.watched.length, 6);
});
test('undo puts back the mark and the place', async t => {
  const { person, device } = await home(t), a = device('Mina', await person('Mina')); await a.use(); W.putPlace('a-n5-1', spot, true); const undo = W.mark(['a-n5-1', 'a-n4-1'], true); assert.equal(W.placeIn('a-n5-1'), null); undo(); assert.equal(W.stateOf('a-n5-1'), 'part'); assert.deepEqual(W.placeIn('a-n5-1'), spot); assert.equal(W.stateOf('a-n4-1'), 'new'); await a.leave(); await a.use(); assert.deepEqual(W.placeIn('a-n5-1'), spot); await a.leave();
});
test('two devices that disagree end up with the latest choice, whichever one sends first', async t => {
  const { person, device } = await home(t), c = await person('Mina'), a = device('Mina', c), b = device('Mina', c); await a.use(); await a.leave(); await b.use(); await b.leave();
  a.off = true; await a.use(false); W.mark(['a-n5-1'], true); assert.equal(W.stateOf('a-n5-1'), 'watched'); await a.leave(); await nap();
  await b.use(false); W.mark(['a-n5-1'], false); await b.leave(); // later, and sent first
  a.off = false; await a.use(false); await W.sendNow(); assert.equal(W.stateOf('a-n5-1'), 'new', 'the answer corrects this device'); await a.leave(); for (const d of [a, b]) { await d.use(); assert.equal(W.stateOf('a-n5-1'), 'new'); await d.leave(); }
  // A mark on one and a place on the other are two separate choices, so neither is lost.
  await a.use(); W.mark(['a-n4-1'], true); await a.leave(); await b.use(false); W.putPlace('a-n4-1', spot, true); await b.leave(); await a.use(); assert.equal(W.isWatched('a-n4-1'), true); assert.deepEqual(W.placeIn('a-n4-1'), spot); await a.leave();
});
test('without a connection, marks are there after a restart, even ones that were sent', async t => {
  const { person, device } = await home(t), a = device('Mina', await person('Mina')); await a.use(); await a.leave(); await a.use(false); W.mark(['a-n5-1'], true); await a.leave(); // sent, but the copy of the account here is older
  a.off = true; await a.use(false); assert.equal(W.stateOf('a-n5-1'), 'watched'); W.mark(['a-n4-1'], true); await a.leave(); await a.use(false); assert.equal(W.stateOf('a-n4-1'), 'watched'); await a.leave();
  a.off = false; await a.use(); await W.sendNow(); await a.leave(); await nap(); await a.use(); W.stateOf('a-n4-1'); W.choose([]); assert.equal(kept.has('kk-watched-mina'), false, 'nothing is left over once the account has it all'); assert.equal(W.stateOf('a-n4-1'), 'watched'); await a.leave();
});
test('places kept on one device move to the account, and a reset leaves nothing behind', async t => {
  const { person, device } = await home(t), a = device('Mina', await person('Mina')); a.disk.set('kk-anime', JSON.stringify({ 'a-n5-1': { s: 1, i: 0, answers: {}, far: 1, name: 'One' } })); await a.use(); assert.equal(W.stateOf('a-n5-1'), 'part'); await W.sendNow(); assert.equal(kept.has('kk-anime'), false); await a.leave(); await a.use(); assert.equal(W.stateOf('a-n5-1'), 'part');
  a.off = true; await a.use(false); W.mark(['a-n4-1'], true); await a.leave(); kept.clear(); for (const [k, v] of a.disk) kept.set(k, v); S.data = { ...structuredClone(a.state), watched: {}, scenes: {}, era: 'new-era' }; assert.equal(W.stateOf('a-n4-1'), 'new'); assert.equal(W.stateOf('a-n5-1'), 'new');
});
test('every series has its step, and the order is the plan\'s', async () => {
  const { orderFrom, watchFrom } = await import('../scripts/anime-order.js'); assert.deepEqual(WATCH, watchFrom(), '@ watch or @ after changed in client/anime/series.txt. Run: node scripts/anime-order.js'); assert.deepEqual(ORDER, orderFrom(), 'run: node scripts/anime-order.js'); assert.deepEqual(Object.values(ORDER).map(x => x.length), [10, 20, 21, 20, 20, 20]);
  for (const a of ANIME) assert.ok(shelf.standing(a), `${a.show} isn't in docs/ANIME-SERIES.md. If its title changed, change it there too, then run: node scripts/anime-order.js`);
  for (const l of shelf.LEVELS) { const steps = shelf.seriesIn(l).filter(s => s.level === l).map(s => s.at.step); assert.deepEqual(steps, [...steps].sort((a, b) => a - b)); } assert.deepEqual([1, 5, 6, 11, 16, 20].map(step => shelf.hardness({ step, of: 20 })), ['easy', 'easy', 'medium', 'tricky', 'hard', 'hard']);
});
test('the big card offers what somebody would want next', () => {
  const ep = (show, level, n) => ({ id: `${level}-${show}-${n}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'), level, series: show, show, n }), list = [ep('What\'s This, Koko?', 'N5', 1), ep('What\'s This, Koko?', 'N5', 2), ep('What\'s This, Koko?', 'N5', 4), ep('Mike\'s Lunch', 'N5', 1), ep('Hello, Mike', 'NEW', 1)], [x1, x2, x4, m1, h1] = list;
  const have = (w, scenes = {}) => { kept.clear(); S.user = { name: 'x' }; S.data = { now: 1, watched: w, scenes, wallet: {} }; }, up = (l = 'N5') => { const r = shelf.upNext(l, list); return r && [r.a.id, r.why]; }, seen = ts => ({ seen: [true, ts] });
  have({}); assert.deepEqual(up(), [x1.id, 'starthere']); assert.deepEqual(up('NEW'), [h1.id, 'starthere']); have({ [x1.id]: seen(5) }); assert.deepEqual(up(), [x2.id, 'nextep']); have({ [x1.id]: seen(5), [x2.id]: { place: [spot, 9] } }); assert.deepEqual(up(), [x2.id, 'continue']);
  have({ [x1.id]: seen(5), [x2.id]: seen(6) }); assert.deepEqual(up(), [x4.id, 'nextep'], 'a gap in the numbers'); have({ [x1.id]: seen(5), [x2.id]: seen(6), [x4.id]: seen(7) }); assert.deepEqual(up(), [m1.id, 'nextseries']); have({}, { [x1.id]: { good: 1 } }); assert.deepEqual(up(), [x2.id, 'nextep'], 'finished before there were marks');
  have(Object.fromEntries(list.map(a => [a.id, seen(3)]))); assert.equal(up(), null);
});
test('episodes are offered in order, in any order, or after another series', t => {
  t.after(() => { for (const k in WATCH) delete WATCH[k]; }); const ep = (series, n, level = 'N5') => ({ id: `${series}-${n}`, level, series, show: series, n }), list = [ep('whats-this', 0, 'NEW'), ...[1, 2, 3, 4].map(n => ep('whats-this', n)), ep('mikes-lunch', 1), ep('mikes-lunch', 2)], [w0, w1, w2, w3, w4, m1, m2] = list;
  const have = (...ids) => { kept.clear(); S.user = { name: 'x' }; S.data = { now: 1, scenes: {}, wallet: {}, watched: Object.fromEntries(ids.map((a, i) => [a.id, { seen: [true, i + 1] }])) }; }, is = x => x && [x.a.id, x.why || x.series?.id || null], next = (l = 'N5') => is(shelf.nextOf(shelf.seriesOf('whats-this', list), l, list)), soon = a => is(shelf.tooSoon(a, list)), up = () => is(shelf.upNext('N5', list));
  have(); assert.deepEqual(next(), [w1.id, 'starthere']); assert.deepEqual(next('NEW'), [w0.id, 'starthere'], 'newcomers begin with the introduction'); assert.equal(soon(w1), null, 'nobody has to see the introduction'); assert.equal(soon(w0), null); assert.deepEqual(soon(w3), [w1.id, null]);
  have(w1); assert.deepEqual(next(), [w2.id, 'nextep']); assert.equal(soon(w2), null); assert.deepEqual(soon(w4), [w2.id, null]);
  have(w3); assert.deepEqual(next(), [w4.id, 'nextep'], 'going on from where somebody chose to start'); assert.deepEqual(up(), next(), 'the big card and the page agree'); assert.equal(soon(w4), null, 'said once, not at every episode');
  have(w3, w4); assert.deepEqual(next(), [w1.id, 'missed']); assert.deepEqual(up(), next()); have(w1, w2, w3, w4); assert.deepEqual(next(), [w1.id, 'again']); assert.deepEqual(up(), [m1.id, 'nextseries']);
  WATCH['whats-this'] = { any: true }; have(); assert.equal(soon(w3), null); have(w3, w4); assert.deepEqual(next(), [w1.id, 'another']); assert.deepEqual(up(), next());
  WATCH['whats-this'] = { after: 'mikes-lunch' }; have(); assert.deepEqual(up(), [m1.id, 'starthere'], 'the earlier series first'); assert.deepEqual(soon(w1), [m1.id, 'mikes-lunch']); have(m1); assert.deepEqual(soon(w1), [m2.id, 'mikes-lunch']); have(m1, m2); assert.equal(soon(w1), null); have(w1); assert.equal(soon(w2), null, 'already begun');
});
test('the library and the end screen can be in Japanese only, with readings', async () => {
  const { WORDS, TABS_JA } = await import('../client/anime-words.js'), { parseTokens, hasKanji } = await import('../client/text.js'); for (const [k, v] of [...Object.entries(WORDS), ...Object.entries(TABS_JA).map(([k, v]) => [k, [k, v]])]) for (const pair of typeof v === 'function' ? [v(1, 'テスト', 'テスト'), v(3, 'テスト', 'テスト')] : [v]) { assert.ok(pair[1] && (pair[0] || k === 'about'), k); for (const x of parseTokens(pair[1])) for (const g of x.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${k}: ${g.t}`); }
  // Every word a page asks for is there.
  for (const f of ['anime-library.js', 'anime-end.js', 'anime.js', 'read.js']) for (const [, k] of readFileSync(new URL('../client/' + f, import.meta.url), 'utf8').matchAll(/\b[WPB]\('(\w+)'/g)) assert.ok(k in WORDS, `${f}: ${k}`);
});
test('the player\'s own state can\'t be caught by another page\'s style, and a fade that\'s interrupted is taken away', () => {
  const text = f => readFileSync(new URL('../client/' + f, import.meta.url), 'utf8'); assert.doesNotMatch(text('ride.css'), /(^|[^\w])(?<!button)\.onlyja/, 'body.onlyja is the whole page in Japanese only'); const js = text('anime.js');
  for (const start of ['async function play() {', 'function pause() {']) { const at = js.indexOf(start); assert.ok(at > 0 && js.slice(at, at + 160).includes('delete screen.dataset.cut'), start); }
});
