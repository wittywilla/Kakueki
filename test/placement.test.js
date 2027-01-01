// Finding a stop: made-up learners at known levels, the questions themselves, and what's saved afterwards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../server/content.js';
import { createApp } from '../server/index.js';
import { stopsOf, begin, answer, nextToAsk, verdict, settled, likely, kindOf } from '../client/placement.js';
import { fair, wrongFor, tooClose } from '../client/same.js';
const content = loadContent('/nonexistent'), stops = stopsOf(content), items = new Map(content.items.map(i => [i.id, i])), where = new Map(stops.flatMap((s, i) => s.items.map(id => [id, i]))), DAY = 86400000;
let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[rnd() * a.length | 0], ok = id => fair(items.get(id));
const START = Object.fromEntries(['N5', 'N4', 'N3', 'N2', 'N1'].map(l => [l, stops.findIndex(s => s.line === l)]));
// Someone whose words run out around `edge`. Kana is known up to a stop and not after it; the rest fades, and each kind can run ahead or behind.
function learner(edge, { off = {}, slip = .03, bluff = .35 } = {}) {
  const memo = new Map(), low = edge <= START.N5, p = (s, k) => low || s < START.N5 ? 1 / (1 + Math.exp((s - edge + .5) / .4)) : .97 / (1 + Math.exp((s - Math.max(START.N5, edge + (off[k] || 0)) + .5) / 5));
  const knows = id => { if (!memo.has(id)) memo.set(id, rnd() < p(where.get(id), kindOf(id))); return memo.get(id); };
  return { knows, reply: id => knows(id) ? (rnd() < slip ? 'wrong' : 'right') : rnd() < bluff ? (rnd() < .25 ? 'right' : 'wrong') : 'unsure' };
}
function place(who, { says = null, cardOf } = {}) {
  const m = begin(stops, cardOf, 0, says); let q; while (!settled(m) && (q = nextToAsk(m, ok))) { const id = pick(stops[q.stop].items.filter(x => kindOf(x) === q.kind && !m.used.has(x) && ok(x))); answer(m, q.stop, id, who.reply(id)); }
  return { m, at: verdict(m).at, n: m.asked.length };
}
test('people land close to where they belong, and seldom too high', () => {
  const kinds = [{}, { bluff: 1 }, { slip: .1 }, { off: { kanji: 40, grammar: -20 } }, { off: { grammar: -35 } }, { off: { kanji: -40 } }], all = []; let known = 0, marked = 0;
  for (const edge of [0, 6, 19, START.N5, 57, START.N4, START.N3, START.N2, START.N1, 244]) for (const k of kinds) {
    const who = learner(edge, k), says = rnd() < .25 ? null : edge, { m, at, n } = place(who, { says }); all.push({ edge, off: at - edge, n }); for (const id of likely(m, at)) if (rnd() < .2) { marked++; if (who.knows(id)) known++; }
  }
  const share = f => all.filter(f).length / all.length, kana = all.filter(r => r.edge <= START.N5);
  if (process.env.SHOW) console.log({ within8: share(r => Math.abs(r.off) <= 8), high: share(r => r.off > 8), known: known / marked, n: all.reduce((t, r) => t + r.n, 0) / all.length });
  assert.ok(kana.filter(r => Math.abs(r.off) <= 3).length / kana.length >= .9, 'kana'); assert.ok(share(r => Math.abs(r.off) <= 10) >= .75); assert.ok(share(r => r.off > 10) <= .05); assert.ok(known / marked >= .93, `only ${known / marked} of what was counted as known was`); assert.ok(all.every(r => r.n <= 33)); assert.ok(all.reduce((t, r) => t + r.n, 0) / all.length <= 23);
});
test('guessing everything never lands anyone high, whatever they say about themselves', () => {
  for (let i = 0; i < 45; i++) { const { at } = place({ reply: () => rnd() < .25 ? 'right' : 'wrong' }, { says: [null, START.N4, START.N1][i % 3] }); assert.ok(at < START.N4, `landed at ${at}`); }
  assert.equal(place({ reply: () => 'unsure' }).at, 0); assert.equal(place({ reply: () => 'unsure' }, { says: START.N1 }).at, 0);
});
test('the first question is a gentle one for someone who isn\'t sure', () => assert.ok(nextToAsk(begin(stops), ok).stop < START.N5 + 20));
test('what was only assumed can be overruled, and what was studied counts', () => {
  const before = new Set(stops.slice(0, START.N2).flatMap(s => s.items)), assumedCard = { rating: 3, s: 90, reps: 1, last: 0 }, real = { rating: 3, s: 40, reps: 6, last: 0 };
  assert.ok(place(learner(START.N5), { cardOf: id => before.has(id) ? assumedCard : null }).at <= START.N5 + 6); assert.ok(Math.abs(place(learner(START.N2), { cardOf: id => before.has(id) ? real : null }).at - START.N2) <= 12);
});
test('every question is fair: three wrong answers that are really wrong, and no word that English gives away', () => {
  for (const s of stops) for (const id of s.items) {
    const i = items.get(id); if (i.kind === 'grammar') { for (const e of i.examples) { const all = [/\{([^}]+)\}/.exec(e.jp)[1], ...e.wrong].map(x => x.replace(/\[[^\]]*\]|\s/g, '')); assert.equal(new Set(all).size, 4, `${id}: ${all}`); } continue; } if (!fair(i) || rnd() > .4) continue; // a different part of the course would only repeat this
    const wrong = wrongFor(i, content, rnd), label = x => x.en || x.romaji; assert.equal(new Set([i, ...wrong].map(label)).size, 4, id); if (i.kind !== 'kana') for (const w of wrong) assert.ok(!tooClose(i, w), `${id} ${w.id}`);
  }
  const v = w => content.items.find(i => i.kind === 'vocab' && i.word === w); assert.ok(tooClose(v('怖い'), v('恐ろしい'))); assert.ok(!tooClose(v('猫'), v('犬'))); assert.ok(!fair(v('コーヒー'))); assert.ok(!fair(v('Tシャツ')));
  for (const s of stops) for (const k of new Set(s.items.map(kindOf))) assert.ok(s.items.some(id => kindOf(id) === k && ok(id)) || s.items.some(ok), s.id);
});
test('the result is saved gently: a few reviews a day, and nothing that was answered is ever dropped', async t => {
  const app = createApp({ dataDir: ':memory:', allowSignup: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); t.after(() => { app.server.close(); app.db.close(); }); const url = `http://127.0.0.1:${app.server.address().port}/api/`; let cookie = '';
  const post = async (p, body) => { const r = await fetch(url + p, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify(body) }); cookie = r.headers.get('set-cookie')?.split(';')[0] || cookie; assert.equal(r.status, 200, p); return r.json(); };
  await post('signup', { name: 'Ada', salt: 'a'.repeat(32), key: 'b'.repeat(64), recovery: 'c'.repeat(64) }); const ids = stops.slice(0, START.N1).flatMap(s => s.items).reverse();
  for (let i = 0; i < ids.length; i += 4000) await post('known', { items: ids.slice(i, i + 4000), from: i, of: ids.length, drop: [] });
  const due = app.db.prepare('SELECT item, due, s FROM cards ORDER BY due').all(), now = Date.now(), day = {}; for (const c of due) { const d = Math.floor((c.due - now) / DAY); day[d] = (day[d] || 0) + 1; }
  assert.equal(due.length, ids.length); assert.ok(Math.max(...Object.values(day)) <= 15, 'a flood'); assert.ok(where.get(due[0].item) > where.get(due.at(-1).item), 'the least certain come first');
  await post('reviews', { reviews: [{ id: 'r1', item: ids[0], skill: 'recognise', rating: 3, ts: now }] }); assert.equal((await post('known', { items: [], drop: ids })).dropped, ids.length - 1); assert.deepEqual(app.db.prepare('SELECT item FROM cards').all().map(c => c.item), [ids[0]]);
  assert.equal((await post('settings', { start: ids[0] })).start, ids[0]);
});
