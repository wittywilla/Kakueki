// The graded tests: how a test is put together, how it's marked, and what the server keeps.
import test from 'node:test'; import assert from 'node:assert/strict'; import { mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { createHash } from 'node:crypto'; import { DatabaseSync } from 'node:sqlite';
import { TESTS, draw, gradedInfo, begin, keep, mark, letter, range, pointsFor, sheetOf, lookBack, seenIn, spoken, practice, stampFor, rewardFor, latelyOf, timeLeft, secondsFor, alike, choose } from '../server/exam.js'; import { graded, gradedInfoOf } from '../server/overall.js'; import { loadContent } from '../server/content.js'; import { createApp } from '../server/index.js';
const content = loadContent('/nonexistent'), LEVELS = Object.keys(TESTS), BOTH = ['short', 'full'], count = o => Object.values(o).reduce((a, b) => a + b, 0), by = qs => new Map(qs.map(q => [q.id, q]));
const random = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const groupOf = q => q.passage || (q.script?.length > 1 ? JSON.stringify(q.script.slice(0, -1)) : q.id), size = q => (q.stem + (q.passage || '') + q.options.join('') + (q.script || []).map(l => l.text).join('')).length;
// Many sittings in a row, each remembering the ones before.
function sittings(level, length, qs, n, rnd, hear = null) { const seen = new Map(), out = []; for (let i = 1; i <= n; i++) { const items = draw(level, length, qs, { seen, rnd, hear }); out.push(items); for (const x of items) seen.set(x.id, i); } return out; }
const types = (items, of) => items.reduce((a, x) => { const t = of.get(x.id).type; a[t] = (a[t] || 0) + 1; return a; }, {});
const grown = (qs, k) => Array.from({ length: k }, (_, i) => qs.map(q => (i ? { ...q, id: `${q.id}x${i}`, ...(q.passage && { passage: q.passage + i }), ...(q.script && { script: q.script.map((l, n) => (n || q.script.length < 2 ? l : { ...l, text: l.text + i })) }) } : q))).flat();

test('every sitting has the right mix, whole groups and no question twice, over 20 sittings', () => {
  for (const level of LEVELS) for (const length of BOTH) for (const seed of [1, 2, 3]) {
    const qs = content.exams[level], of = by(qs), groups = new Map(); for (const q of qs) { const k = q.type + groupOf(q); groups.set(k, [...(groups.get(k) || []), q.id]); }
    for (const items of sittings(level, length, qs, 20, random(seed))) {
      const ids = items.map(x => x.id), have = new Set(ids); assert.equal(have.size, ids.length); assert.deepEqual(types(items, of), TESTS[level][length], `${level} ${length}`); assert.deepEqual([...new Set(items.map(x => of.get(x.id).type))], Object.keys(TESTS[level][length]), 'in the real test\'s order');
      for (const g of groups.values()) { const got = g.filter(id => have.has(id)); assert.ok(!got.length || got.length === g.length, `${level}: ${g} split`); if (got.length > 1) assert.deepEqual(ids.slice(ids.indexOf(g[0]), ids.indexOf(g[0]) + g.length), g, 'next to each other, in order'); }
    }
  }
});
test('a question comes back only when nothing fresher fits', () => {
  for (const level of LEVELS) for (const length of BOTH) for (const k of [1, 3]) {
    const qs = grown(content.exams[level], k), of = by(qs), all = sittings(level, length, qs, 20, random(7)), last = new Map();
    // One that's fresher may only be passed over when it's too like something already in the test.
    all.forEach((items, n) => { const here = items.map(x => of.get(x.id)), ids = new Set(items.map(x => x.id)); for (const x of items) { const t = of.get(x.id).type, when = last.get(x.id); if (when === undefined || !['kanji-reading', 'orthography', 'context', 'paraphrase', 'usage', 'grammar', 'composition', 'word-formation', 'task', 'point', 'gist', 'utterance', 'quick-response'].includes(t)) continue; for (const q of qs) if (q.type === t && !ids.has(q.id) && (last.get(q.id) ?? -1) < when) assert.ok(here.some(h => alike(h, q)), `${level} ${length} ${x.id} came back before ${q.id}`); } for (const x of items) last.set(x.id, n); });
  }
  // Groups of different sizes: a fresh group of three is better than a fresh single and two old ones.
  const q = (id, passage) => ({ id, type: 'mid-passage', section: 'reading', passage, stem: 's', options: ['a', 'b', 'c', 'd'], answer: 0, explain: 'x' }), qs = [q('one', 'A'), ...'123'.split('').map(i => q('t' + i, 'B')), q('o1', 'C'), q('o2', 'D')];
  for (let i = 0; i < 50; i++) assert.deepEqual(draw('N3', 'short', qs, { seen: new Map([['o1', 1], ['o2', 1]]), rnd: random(i) }).map(x => x.id), ['t1', 't2', 't3']);
});
test('no test is much heavier to read or hear than another', () => {
  for (const level of LEVELS) for (const length of BOTH) {
    const qs = content.exams[level], of = by(qs), sizes = [1, 2, 3, 4, 5].flatMap(s => sittings(level, length, qs, 20, random(s))).map(items => new Set(items.map(x => groupOf(of.get(x.id)))).size && items.reduce((a, x) => a + size(of.get(x.id)), 0)), mean = sizes.reduce((a, b) => a + b) / sizes.length, sd = Math.sqrt(sizes.reduce((a, b) => a + (b - mean) ** 2, 0) / sizes.length);
    assert.ok(sd / mean < .15, `${level} ${length}: ${(100 * sd / mean).toFixed(1)}%`);
  }
});
test('pools of any size work, or say they can\'t', () => {
  for (const level of LEVELS) {
    assert.deepEqual(Object.keys(gradedInfo(level, content.exams[level])), BOTH); assert.deepEqual(gradedInfo(level, []), {}); assert.deepEqual(gradedInfo(level, undefined), {}); assert.deepEqual(draw(level, 'full', []), []);
    assert.deepEqual(gradedInfo(level, content.exams[level].filter(q => q.section !== 'listening')), {}); const info = gradedInfo(level, content.exams[level]); for (const l of BOTH) assert.equal(info[l].count, count(TESTS[level][l])); assert.equal(info.full.seconds, 60 * count(TESTS[level].time));
    for (let n = 5; n < content.exams[level].length; n += 17) { const qs = content.exams[level].filter((_, i) => i * 7 % content.exams[level].length < n), items = draw(level, 'full', qs, { rnd: random(n) }); assert.equal(new Set(items.map(x => x.id)).size, items.length); const t = types(items, by(qs)); for (const k in t) assert.ok(t[k] <= TESTS[level].full[k]); }
  }
});
test('options move, except where that would be wrong', () => {
  for (const level of LEVELS) {
    const qs = content.exams[level], of = by(qs), at = [0, 0, 0, 0]; let n = 0;
    for (const items of sittings(level, 'full', qs, 40, random(5))) for (const { id, order } of items) {
      const q = of.get(id), own = q.options.map((_, i) => i); assert.deepEqual([...order].sort(), own); if (q.spokenOptions || /the (first|last) answer|The fourth should|The last one|the last one/.test(q.explain)) { assert.deepEqual(order, own, id); continue; } if (order.length === 4) { at[order.indexOf(q.answer)]++; n++; }
      if (q.type === 'composition') { const [a, b] = q.stem.split('＿＿ ＿＿ ★ ＿＿'), flat = s => s.replace(/\s/g, ''); assert.ok(!flat(q.explain).includes(flat(a + order.map(i => q.options[i]).join('') + b)), id + ' gives the sentence away'); }
    }
    for (const x of at) assert.ok(Math.abs(x / n - .25) < .05, `${level}: ${at}`);
  }
});
test('an unrecorded listening question is left out of a test you listen to', () => {
  const qs = content.exams.N3, of = by(qs), tasks = qs.filter(q => q.type === 'task'), hear = q => q.type !== 'task' || tasks.indexOf(q) < 2;
  for (let i = 0; i < 30; i++) { const items = draw('N3', 'short', qs, { hear, rnd: random(i) }); assert.ok(items.every(x => !x.written)); for (const x of items) assert.ok(of.get(x.id).section !== 'listening' || hear(of.get(x.id))); }
  const full = draw('N3', 'full', qs, { hear }); assert.equal(full.filter(x => of.get(x.id).type === 'task').length, 2, 'never put in, even when there are too few'); assert.ok(full.every(x => !x.written)); assert.ok(draw('N3', 'full', qs).every(x => !!x.written === (of.get(x.id).section === 'listening')));
  const q = qs.find(x => x.spokenOptions); assert.equal(spoken(q).length, q.script.length + q.options.length); assert.match(spoken(q).at(-1)[0], /^(さん|よん)。/);
});
test('grades, ranges and points are exact', () => {
  const g = (score, need, pass) => letter({ score, need, pass });
  for (const [need, a, b] of [[80, 130, 100], [90, 135, 108], [95, 138, 112], [100, 140, 116]]) { assert.equal(g(180, need, true), 'A'); assert.equal(g(a, need, true), 'A'); assert.equal(g(a - 1, need, true), 'B'); assert.equal(g(b, need, true), 'B'); assert.equal(g(b - 1, need, true), 'C'); assert.equal(g(need, need, true), 'C'); assert.equal(g(need - 1, need, false), 'D'); assert.equal(g(need - 20, need, false), 'D'); assert.equal(g(need - 21, need, false), 'E'); assert.equal(g(0, need, false), 'E'); assert.equal(g(150, need, false), 'D', 'held back by one section'); }
  assert.deepEqual([[0, 0], [1, 0], [2, 0], [39, 0], [40, 0], [90, 0], [90, 15], [90, 20], [30, 18]].map(([n, l]) => pointsFor(n, l)), [0, 0, 1, 19, 20, 20, 5, 0, 2]);
  const e = { parts: [{ score: 60, max: 120, min: 38 }, { score: 30, max: 60, min: 19 }], score: 90, need: 80, pass: true }; assert.deepEqual(range(e, [{ right: 10, count: 20 }, { right: 5, count: 10 }]), { low: 69, high: 111, sure: false }); assert.deepEqual(range(e, [{ right: 1000, count: 2000 }, { right: 500, count: 1000 }]), { low: 88, high: 92, sure: true });
  assert.deepEqual(range({ ...e, parts: [{ score: 120, max: 120, min: 38 }, { score: 6, max: 60, min: 19 }], score: 126, pass: false }, [{ right: 44, count: 44 }, { right: 2, count: 20 }]).sure, true);
});
test('a marked test, from start to finish', () => {
  for (const level of LEVELS) for (const length of BOTH) {
    const qs = content.exams[level], of = by(qs), items = draw(level, length, qs, { rnd: random(3) }), s0 = begin({ length, timer: 'on', sound: 'read' }, { id: 'x', level, now: 5, items, was: null }), right = Object.fromEntries(items.map(x => [x.id, x.order.indexOf(of.get(x.id).answer)]));
    const sheet = sheetOf(s0, qs); assert.ok(!/"(answer|explain|order|items|left|paper)"/.test(JSON.stringify(sheet))); for (const q of sheet.questions) assert.equal(q.options[right[q.id]], of.get(q.id).options[of.get(q.id).answer]);
    const all = mark(keep(s0, { answers: right }), qs); assert.deepEqual([all.right, all.estimate.score, all.graded.grade, all.estimate.pass, all.graded.sure], [items.length, 180, 'A', true, true]);
    const wrong = mark(keep(s0, { answers: Object.fromEntries(Object.entries(right).map(([id, n]) => [id, (n + 1) % of.get(id).options.length])) }), qs); assert.deepEqual([wrong.right, wrong.estimate.score, wrong.graded.grade, wrong.graded.low], [0, 0, 'E', 0]);
    const half = mark(keep(s0, { answers: Object.fromEntries(Object.entries(right).filter((_, i) => i % 2)) }), qs); assert.equal(half.right, items.length >> 1); assert.equal(half.detail[0].given, null); assert.equal(half.graded.answered, items.length >> 1); assert.equal(half.graded.read, half.graded.heard);
    const back = lookBack({ id: 1, level, ts: 9, seconds: 1, result: JSON.parse(JSON.stringify(half)) }, qs); for (const q of back.questions) { assert.equal(q.options[q.answer], of.get(q.id).options[of.get(q.id).answer]); assert.equal(q.ok, q.given === q.answer); assert.ok(q.explain); } assert.equal(lookBack({ result: half }, qs.slice(1)).questions.filter(q => q.gone).length, items.some(x => x.id === qs[0].id) ? 1 : 0);
  }
  // No answers in listening: under that section's minimum, so it isn't a pass however good the rest is.
  const qs = content.exams.N3, of = by(qs), items = draw('N3', 'full', qs), s = keep(begin({ length: 'full' }, { id: 'x', level: 'N3', now: 1, items }), { answers: Object.fromEntries(items.filter(x => of.get(x.id).section !== 'listening').map(x => [x.id, x.order.indexOf(of.get(x.id).answer)])) }), r = mark(s, qs); assert.deepEqual([r.estimate.score, r.estimate.pass, r.graded.grade], [120, false, 'D']);
});
test('saving keeps what was there, and ignores nonsense', () => {
  const qs = content.exams.N5, items = draw('N5', 'short', qs), [a, b] = items.map(x => x.id); let s = begin({ length: 'short', timer: 'on' }, { id: 'x', level: 'N5', now: 1, items, was: null });
  s = keep(s, { answers: { [a]: 1 }, at: 3, spent: 50 }); s = keep(s, { answers: { [b]: 2, nope: 1, [a]: 9 }, spent: 20, at: 9999, read: [b, 'nope', b], timer: 'over' }); assert.deepEqual([s.answers, s.at, s.spent, s.read, s.timer], [{ [a]: 1, [b]: 2 }, items.length - 1, 50, [b], 'over']);
  for (const bad of [{}, { answers: 'no', read: 5, at: 'x', spent: NaN, timer: 'on' }, { answers: null }, { answers: { [a]: 1.5, [b]: -1 } }]) assert.deepEqual(keep(s, bad), s); assert.equal(keep({ ...s, timer: 'off' }, { timer: 'over' }).timer, 'off');
  const next = begin({ length: 'short' }, { id: 'y', level: 'N5', now: 2, items: [], was: s }); assert.deepEqual(next.left, [a, b]); assert.deepEqual([...seenIn([{ ts: 9, result: { detail: [{ id: a }] } }], s)], [[a, 9], [b, 1]]);
});

const K = s => createHash('sha256').update(s).digest('hex');
async function serve(t, dataDir = ':memory:') {
  const app = createApp({ dataDir, allowSignup: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); const stop = () => { app.server.close(); app.server.closeAllConnections(); app.db.close(); }; t.after(() => { try { stop(); } catch {} });
  const as = async name => { let cookie = ''; const call = async (m, p, b) => { const r = await fetch(`http://127.0.0.1:${app.server.address().port}/api/${p}`, { method: m, headers: { cookie, ...(b && { 'content-type': 'application/json' }) }, body: b && JSON.stringify(b) }), c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; return { status: r.status, body: await r.json() }; }; const r = await call('POST', 'signup', { name, salt: K(name).slice(0, 32), key: K('k'), recovery: K('r') }); if (r.status !== 200) assert.equal((await call('POST', 'login', { name, key: K('k') })).status, 200); return { get: p => call('GET', p), post: (p, b) => call('POST', p, b) }; }; return { app, as, stop };
}
test('the server keeps a sitting, marks it once, and keeps people apart', async t => {
  const { as } = await serve(t), a = await as('one'), b = await as('two'), today = new Date().toISOString().slice(0, 10), s = (await a.post('graded/start', { level: 'N5', length: 'short', sound: 'hear', timer: 'on' })).body; assert.ok(s.questions.filter(q => q.section === 'listening').every(q => q.written), 'no voice here, so listening is written');
  assert.deepEqual((await a.get('graded?level=N5')).body.going, s, 'reloading gives the same test'); assert.equal((await b.get('graded?level=N5')).body.going, null); assert.equal((await b.post('graded/save', { level: 'N5', id: s.id, answers: {} })).status, 410); assert.equal((await b.post('graded/finish', { level: 'N5', id: s.id })).status, 410); assert.equal((await a.post('graded/finish', { level: 'N5', id: s.id })).status, 400);
  const known = by(content.exams.N5), answers = Object.fromEntries(s.questions.map(q => { const { options, answer } = known.get(q.id); return [q.id, q.options.findIndex(o => o !== options[answer])]; })); /* all wrong, so luck can't pass it */ await a.post('graded/save', { level: 'N5', id: s.id, answers, at: 12, spent: 30 }); const st = (await a.get('state')).body; assert.deepEqual(st.graded.N5.going, { answered: 30, count: 30, length: 'short' }); assert.equal((await a.get('graded?level=N5')).body.going.at, 12);
  const [x, y] = await Promise.all([1, 2].map(() => a.post('graded/finish', { level: 'N5', id: s.id, day: today }))); for (const r of [x, y]) delete r.body.newStamps; /* only the first one brings them */ assert.deepEqual(x, y); assert.deepEqual([x.body.points, x.body.graded.bonus], [25, 10], 'ten of them for finishing against the clock'); const after = (await a.get('state')).body; assert.equal(after.wallet.points, st.wallet.points + 25 + 10, 'points, and tapping in'); assert.equal(after.graded.N5.times, 1); assert.equal(after.graded.N5.going, null); assert.deepEqual(after.exams, [], 'practice results are separate');
  assert.equal((await b.get('graded/result?id=' + x.body.id)).status, 404); assert.equal((await a.get('graded/result?id=' + x.body.id)).body.questions.length, 30);
  // A second one the same day earns only what's left of the 20, and a third nothing.
  const pts = []; for (let i = 0; i < 2; i++) { const s2 = (await a.post('graded/start', { level: 'N4', length: 'short', sound: 'read' })).body; pts.push((await a.post('graded/finish', { level: 'N4', id: s2.id, answers: Object.fromEntries(s2.questions.map(q => [q.id, 1])) })).body.points); } assert.deepEqual(pts, [5, 0]);
  const full = (await a.post('graded/start', { level: 'N5', length: 'full', sound: 'read' })).body, was = new Set(s.questions.map(q => q.id)); assert.ok(full.questions.filter(q => ['kanji-reading', 'grammar', 'task'].includes(q.type)).every(q => !was.has(q.id)) , 'fresh questions first');
  const ex = (await a.get('export')).body.exams; assert.equal(ex.length, 3); assert.ok(JSON.parse(ex[0].result).graded);
});
test('practice papers stay as they were, and newer files only feed graded tests', async t => {
  const { as, app } = await serve(t), a = await as('one'); app.content.exams.N5.push({ ...app.content.exams.N5[0], id: 'n5c-l-01', paper: 0 }); const qs = (await a.get('exam?level=N5')).body.questions; assert.equal(qs.length, practice(app.content.exams.N5).length); assert.ok(!qs.some(q => q.id === 'n5c-l-01')); assert.deepEqual(Object.keys((await a.get('state')).body.examInfo.N5), ['1', '2']); assert.equal((await a.post('exam', { level: 'N5', ids: ['n5c-l-01'] })).status, 400);
});
test('a database from before graded tests upgrades, with its results as they were', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'kk-graded-')); t.after(() => rmSync(dir, { recursive: true, force: true })); const one = await serve(t, dir), a = await one.as('one'), qs = (await a.get('exam?level=N5')).body.questions; await a.post('exam', { level: 'N5', ids: qs.map(q => q.id), answers: {}, seconds: 5 }); const was = (await a.get('state')).body; one.stop();
  const db = new DatabaseSync(join(dir, 'kakueki.db')); db.exec('DROP TABLE sittings'); db.close(); const two = await serve(t, dir), b = await two.as('one'), now = (await b.get('state')).body; assert.deepEqual([now.exams, now.wallet], [was.exams, was.wallet]); assert.equal((await b.post('graded/start', { level: 'N5', length: 'short' })).status, 200); two.stop(); /* Windows can't delete a file that's open */
});
test('a timed test runs on the server\'s clock, and only a real one is rewarded', () => {
  const qs = content.exams.N5, of = by(qs), items = draw('N5', 'short', qs), T = 1e12, sec = secondsFor('N5', items, qs), make = b => begin({ length: 'short', ...b }, { id: 'x', level: 'N5', now: T, items, was: null, seconds: sec }), good = Object.fromEntries(items.map(x => [x.id, x.order.indexOf(of.get(x.id).answer)])), none = { points: 0, bonus: 0 };
  assert.equal(sec, gradedInfo('N5', qs).short.seconds); assert.deepEqual([{}, { timer: 'yes' }, { timer: 'off', extra: 2 }, { timer: 'on' }, { timer: 'on', extra: 1.5 }, { timer: 'on', extra: 2 }, { timer: 'on', extra: 9 }].map(b => { const s = make(b); return [s.timer, s.limit / sec]; }), [['off', 1], ['off', 1], ['off', 1], ['on', 1], ['on', 1.5], ['on', 2], ['on', 1]]);
  const s = make({ timer: 'on' }), end = T + sec * 1000; assert.deepEqual([timeLeft(s, T), timeLeft(s, T + 1500), timeLeft(s, end), timeLeft(s, end + 1e6), timeLeft(make({}), T)], [sec, sec - 1, 0, 0, null]);
  // Answers on their way when time runs out still count. Later ones are kept, but it's not a timed test any more. Saying the same again changes nothing.
  assert.equal(keep(s, { answers: good }, end + 20000).timer, 'on'); const late = keep(s, { answers: good }, end + 20001); assert.equal(late.timer, 'over'); assert.deepEqual(late.answers, good); assert.equal(keep(keep(s, { answers: good }, T), { answers: good, timer: 'on' }, end + 9e6).timer, 'on'); assert.equal(keep(s, { timer: 'over' }, T).timer, 'over'); assert.equal(keep(late, { timer: 'on' }, T).timer, 'over');
  const over = (b, n, now = T + 5000, lately = none) => { const m = mark(keep(make(b), { answers: Object.fromEntries(Object.entries(good).slice(0, n)) }, T), qs, { now, lately }); return [m.graded.stamp, m.points, m.graded.bonus, m.graded.out]; };
  assert.deepEqual([over({ timer: 'on' }, 30), over({ timer: 'on', extra: 2 }, 30), over({}, 30), over({ timer: 'on' }, 15), over({ timer: 'on' }, 14), over({ timer: 'on' }, 15, end), over({ timer: 'on' }, 30, end), over({}, 15, end)], [['top', 35, 20, false], ['top', 35, 20, false], [null, 15, 0, false], ['finish', 17, 10, false], [null, 7, 0, false], ['finish', 17, 10, true], ['top', 35, 20, false], [null, 7, 0, false]]);
  assert.deepEqual(over({ timer: 'on' }, 30, T + 5000, { points: 15, bonus: 20 }), ['top', 5, 0, false], 'the stamp again, but the extra points only once'); assert.deepEqual([stampFor({ timer: 'on', answered: 5, count: 10, pass: true, grade: 'C' }), stampFor({ timer: 'over', answered: 10, count: 10, pass: true, grade: 'A' })], ['pass', null]); assert.deepEqual(rewardFor('pass', 3, none), { points: 18, bonus: 15 });
  const row = (h, points, bonus) => ({ ts: T - h * 3600e3, result: { points, graded: { bonus } } }); assert.deepEqual(latelyOf([row(1, 35, 20), row(19, 4, 0), row(20, 40, 20), { ts: T, result: {} }], T), { points: 19, bonus: 20 });
});
test('the server rewards a timed finish once a day, keeps its stamps, and shows what\'s left of the clock', async t => {
  const { as, app } = await serve(t), a = await as('one'), go = async (level, timer, n = 99) => { const s = (await a.post('graded/start', { level, length: 'short', timer, sound: 'read' })).body, of = by(content.exams[level]); return (await a.post('graded/finish', { level, id: s.id, timer, answers: Object.fromEntries(s.questions.slice(0, n).map(q => [q.id, q.options.indexOf(of.get(q.id).options[of.get(q.id).answer])])) })).body; };
  const s = (await a.post('graded/start', { level: 'N5', length: 'short', timer: 'on', extra: 1.5, sound: 'read' })).body; assert.ok(s.clock <= s.limit && s.clock > s.limit - 5 && s.extra === 1.5); app.db.prepare("UPDATE sittings SET sitting=json_set(sitting,'$.started',json_extract(sitting,'$.started')-600000)").run(); assert.ok(Math.abs((await a.get('graded?level=N5')).body.going.clock - (s.limit - 600)) < 5, 'leaving doesn\'t stop it');
  assert.deepEqual([(await go('N5', 'off')).points, (await go('N5', 'on')).points, (await go('N4', 'on')).points], [15, 25, 0]); const g = (await a.get('state')).body.graded; assert.deepEqual([g.N5.stamps, g.N4.stamps, g.N3.stamps, g.ALL.stamps], [['finish', 'pass', 'top'], ['finish', 'pass', 'top'], [], []]); assert.deepEqual((await a.get('graded?level=N5')).body.past.map(r => r.timer), ['off', 'on']);
});
test('a voice with too few lines offers reading instead, and no voice at all means reading', () => {
  const ask = (level, hear) => graded('start', { level, length: 'full' }, { pools: content.exams, info: gradedInfoOf(content.exams), now: 1, id: 'x', was: null, rows: () => [], hear });
  for (const l of ['N5', 'ALL']) { assert.ok(ask(l, () => false).reply.questions.filter(q => q.section === 'listening').every(q => q.written)); assert.ok(ask(l, () => true).reply.questions.every(q => !q.written)); }
  assert.match(ask('N2', q => q.type === 'task').error[1], /Read them instead/); assert.match(ask('ALL', q => q.type === 'task' && q.id.startsWith('n5')).error[1], /Read them instead/);
});
test('two questions in one test are never near-copies or about the same word', () => {
  const q = (stem, o = {}) => ({ type: 'grammar', stem, options: ['a', 'b'], answer: 1, ...o }); const say = text => q('', { type: 'quick-response', script: [{ text }, { text: '最もよい返事を選んでください。' }] });
  assert.ok(alike(say('お茶をもう一杯いかがですか。'), say('お茶を もう一杯、いかがですか。'))); assert.ok(!alike(say('何か飲みますか。'), say('ただいま。')), 'the instruction doesn\'t count'); assert.ok(alike(q('<u>車</u>が ある。', { type: 'kanji-reading' }), q('あの くるまは だれの?', { type: 'orthography', options: ['東', '車'] }))); assert.ok(!alike(q(''), q('')));
  const near = q('あいうえお'), twin = q('あいうえおか'), other = q('まみむめも'), unit = x => ({ qs: [x], size: 5 }); for (let i = 0; i < 20; i++) assert.deepEqual(choose([unit(twin), unit(other)], 1, () => 0, random(i), [near])[0].qs, [other]);
  for (const l of LEVELS) { const of = by(content.exams[l]); for (const items of sittings(l, 'full', content.exams[l], 4, random(5))) { const qs = items.map(x => of.get(x.id)); let n = 0; qs.forEach((a, i) => qs.slice(i + 1).forEach(b => { if (!(a.passage && a.passage === b.passage) && JSON.stringify(a.script?.slice(0, -1)) !== JSON.stringify(b.script?.slice(0, -1)) && alike(a, b)) n++; })); assert.ok(n < 1, `${l}: ${n}`); } }
});
test('papers 3 and up never leave the server outside a graded test', async t => {
  const { as, app } = await serve(t), a = await as('one'), pool = app.content.exams.N5, secret = pool.filter(q => q.paper === 1).map(q => ({ ...q, id: q.id.replace('n5-', 'n5z-'), stem: 'ヒミツ' + q.stem, explain: 'SECRET ' + q.explain, paper: 0 })); pool.push(...secret); const leak = r => /n5z-|ヒミツ|SECRET/.test(JSON.stringify(r.body ?? ''));
  for (const u of ['exam?level=N5', 'state', 'content', 'export', 'graded?level=N5', 'graded?level=ALL', 'status', 'voices', 'graded/result?id=1']) { const r = await a.get(u); assert.ok(r.status < 500 && !leak(r), u); }
  const ids = secret.map(q => q.id), r = await a.post('exam', { level: 'N5', ids, answers: {} }); assert.equal(r.status, 400, 'practice won\'t mark them'); const both = await a.post('exam', { level: 'N5', ids: [...ids, pool[0].id], answers: {} }); assert.equal(both.body.count, 1); assert.ok(!leak(both)); assert.ok(!leak(await a.get('state')));
  const s = (await a.post('graded/start', { level: 'N5', length: 'full' })).body; assert.ok(s.questions.some(q => q.id.startsWith('n5z-')), 'graded tests do use them'); assert.ok(!/SECRET|"answer"/.test(JSON.stringify(s)), 'without the answers until it\'s marked');
});
