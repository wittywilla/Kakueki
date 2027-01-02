// The stamps for anime: one for every episode, and a rare one for a whole season or series.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createApp } from '../server/index.js';
import { ANIME } from '../client/anime-list.js';
import { catalogue } from '../client/stamp-list.js';
import { earned } from '../client/stamp-rules.js';
import { checkEarn, checkStamp, OUR_FINISHES, OWN_WAYS } from '../client/stamp-format.js';
import { bare } from '../client/stamp-format.js';
import { loadContent } from '../server/content.js';
globalThis.Audio ??= class {}; globalThis.document ??= { createElement: () => ({}), addEventListener() {}, getElementById: () => null, querySelector: () => null, documentElement: { dataset: {} } }; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { WORDS } = await import('../client/notebook-words.js');
const K = s => createHash('sha256').update(s).digest('hex'), content = loadContent('/nonexistent'), list = catalogue(content), whole = list.filter(s => s.earn.when === 'season'), today = () => new Date().toISOString().slice(0, 10);
const facts = scenes => Object.fromEntries(Object.entries({ scenes, journeys: [], days: [], writing: [], exams: [], met: new Map() }).map(([k, v]) => [k, () => v])), got = (scenes, l = whole) => earned(l, facts(scenes), new Map(), content).map(r => r.id);
async function start(t) {
  const app = createApp({ dataDir: ':memory:', allowSignup: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); t.after(() => { app.server.close(); app.server.closeAllConnections?.(); app.db.close(); });
  const base = `http://127.0.0.1:${app.server.address().port}`, person = async name => { let cookie = ''; const call = async (path, body) => { const r = await fetch(base + '/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', origin: base, cookie }, body: body && JSON.stringify(body) }), c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; return { status: r.status, body: await r.json() }; }; assert.equal((await call('signup', { name, salt: K('s').slice(0, 32), key: K(name), recovery: K('r') })).status, 200); return call; };
  return { db: app.db, person };
}

test('every listed episode gives its own stamp at once, whichever way it ends', async t => {
  const { person } = await start(t); assert.ok(ANIME.length > 20);
  for (const ending of ['good', 'oops']) {
    const me = await person('Fan ' + ending), have = new Set();
    for (const a of ANIME) { const r = await me('scenes', { id: a.id, ending, day: today() }); assert.equal(r.status, 200, a.id); const fresh = (r.body.newStamps || []).map(s => s.id); assert.ok(fresh.includes('s:' + a.id), `${a.id}, ${ending}: no stamp`); fresh.forEach(id => have.add(id)); assert.equal((await me('scenes', { id: a.id, ending: ending === 'good' ? 'oops' : 'good', day: today() })).body.newStamps?.some(s => s.id === 's:' + a.id) || false, false, 'only once'); }
    const kept = (await me('stamps')).body.stamps; for (const a of ANIME) assert.ok(kept['s:' + a.id], a.id);
    // With everything that's out finished, a rare one comes only where nothing is still to come.
    assert.deepEqual([...have].filter(id => whole.some(s => s.id === id)).sort(), whole.filter(s => s.earn.of.length === s.earn.n).map(s => s.id).sort());
  }
});
test('episodes finished before there were stamps count, and ones only marked as watched don\'t', async t => {
  const { db, person } = await start(t), me = await person('Mina'), then = Date.now() - 60 * 864e5, [a, b, c] = ANIME; db.prepare("INSERT INTO scenes(user,id,ending,times,last) VALUES(1,?,'oops',1,?)").run(a.id, then);
  assert.equal((await me('watched', { rows: ANIME.slice(1).map(x => ({ id: x.id, what: 'seen', v: true, ts: Date.now() })) })).status, 200); await me('watched', { rows: [{ id: c.id, what: 'place', v: { s: 9, i: 9, far: 9, pct: 100, answers: { 0: true } }, ts: Date.now() }] });
  const { stamps } = (await me('stamps')).body; assert.equal(stamps['s:' + a.id], then, 'dated when it was finished'); assert.ok(!stamps['s:' + b.id] && !stamps['s:' + c.id]); assert.ok(!whole.some(s => stamps[s.id]));
  await me('watched', { rows: [{ id: a.id, what: 'seen', v: false, ts: Date.now() }] }); assert.ok((await me('stamps')).body.stamps['s:' + a.id], 'taking the mark off doesn\'t take the stamp');
});
test('a season or a series is never given early', () => {
  const all = ids => ids.map((id, i) => ({ id, ending: 'good', last: 100 + i })); assert.ok(whole.length > 10);
  assert.deepEqual(got(all(ANIME.map(a => a.id))).sort(), whole.filter(s => s.earn.of.length === s.earn.n).map(s => s.id).sort());
  for (const s of whole) {
    assert.ok(s.earn.of.length <= s.earn.n, s.id); assert.ok(s.earn.of.every(id => ANIME.find(a => a.id === id)?.n > 0), s.id);
    if (s.earn.of.length < s.earn.n) assert.deepEqual(got(all(s.earn.of), [s]), [], `${s.id} has more episodes to come`);
    // The same stamp once the rest are out: every one of them is needed, and it has the last one's date.
    const full = [...s.earn.of, ...Array.from({ length: s.earn.n - s.earn.of.length }, (_, i) => 'later-' + i)], done = { ...s, earn: { ...s.earn, of: full } }; assert.deepEqual(got(all(full.slice(0, -1)), [done]), []); assert.deepEqual(earned([done], facts(all(full)), new Map(), content), [{ id: s.id, ts: 99 + full.length }]);
  }
  for (const bad of [{ of: ['a', 'b'], n: 1 }, { of: [], n: 3 }, { of: ['a'] }, { of: ['a'], n: 999 }]) assert.throws(() => checkEarn({ when: 'season', ...bad })); assert.ok(!OWN_WAYS.includes('season'));
});
test('every series has one foil stamp, and foil is for nothing else', () => {
  const foil = list.filter(s => s.design.finish === 'foil'); assert.deepEqual(foil.map(s => s.id).sort(), [...new Set(ANIME.map(a => a.series))].map(s => 's:series:' + s).sort());
  const own = { id: 'own:abcdefgh:abcdef', en: 'x', earn: { when: 'hand' }, design: { shape: 'round', border: 'double', ink: '#B3352B', finish: 'foil', parts: [{ part: 'mike' }] } }; assert.ok(OUR_FINISHES.includes('foil')); let kept; try { kept = checkStamp(own).design.finish; } catch { /* turned away is fine too */ } assert.notEqual(kept, 'foil', 'owners can\'t print it');
  for (const s of whole) assert.doesNotMatch(s.how, /undefined/);
});
test('the book\'s own words are there in both languages, with every reading', () => {
  const args = { of: [1, 2], total: [1, 2], special2: [1, 2], leaf: ['x', 1, 2], pages: [1, 2, 3], page: [1, 2], seen: [1, 12], more: [3, 1], collected: ['x'], secret2: ['x'], from: ['x'] };
  for (const [k, v] of Object.entries(WORDS)) for (const a of typeof v === 'function' ? [args[k] || [1, 2], (args[k] || [1, 2]).map(x => (typeof x === 'number' ? 0 : x))] : [null]) { const [en, ja] = a ? v(...a) : v; assert.ok(en && ja, k); assert.doesNotMatch(en + ja, /undefined|NaN/, k); assert.doesNotMatch(ja.replace(/[\u4e00-\u9fff々〆]+\[[\u3040-\u30ff]+\]/g, ''), /[\u4e00-\u9fff]/, `${k}: a kanji without its reading`); assert.ok(bare(ja)); }
});
test('a script may name a thing stamps don\'t have, or a pale ink, and still get a sound stamp', () => {
  const mine = list.filter(s => s.section === 'anime'); assert.equal(mine.filter(s => s.earn.when === 'scene').length, ANIME.length);
  for (const s of mine) { assert.ok(s.design.parts.length, s.id); assert.ok(checkStamp(s, { ours: true }), s.id); }
});
