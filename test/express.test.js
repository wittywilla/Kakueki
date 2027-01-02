import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto';
import { TIERS, STAMPS, draw, poolOf, countFor, sound, settle, tierOf, evenOf, limitOf, parOf, isRight, decide, TYPED, skillOf } from '../client/express-rules.js'; import { makeClock } from '../client/clock.js'; import { loadContent, CONTENT } from '../server/content.js'; import { createApp } from '../server/index.js'; import { parseTokens, plain } from '../client/text.js';
const c = loadContent('/nonexistent', CONTENT), items = c.byId, all = () => true, K = s => createHash('sha256').update(s).digest('hex'), lessons = c.stations.flatMap(s => s.lessons.map((_, n) => `${s.id}/${n}`)), len = s => [...String(s || '')].length;
const dice = (seed = 7) => () => (seed = seed * 16807 % 2147483647) / 2147483647, tiles = e => parseTokens(e.jp.replace(/[{}]/g, '')).filter(t => !t.punct).map(t => t.surface), gap = e => plain(/\{([^}]+)\}/.exec(e.jp)[1]);
const right = q => { const i = items.get(q.i); return q.f === 'gap' ? gap(i.examples[q.e]) : q.f === 'order' ? tiles(i.examples[q.e]) : q.f === 'type' ? i.romaji : TYPED.includes(q.f) ? i.kana : q.i; };
const mix = (scope, o = {}) => { const pool = poolOf(scope, c, all); return draw({ scope, pool, items, content: c, met: all, rnd: dice(), ...o }); }, play = (qs, ms, wrong = []) => qs.map((q, n) => ({ g: wrong.includes(n) ? null : right(q), ms }));

test('every lesson in the course makes a fair challenge', () => {
  for (const scope of [...lessons, ...['KANA', 'N5', 'N4', 'N3', 'N2', 'N1', 'EK', 'TK'].map(l => 'line:' + l)]) {
    const pool = poolOf(scope, c, all), qs = mix(scope, { hear: true }); assert.equal(qs.length, countFor(scope, pool.length), scope); assert.ok(sound(qs, { scope, pool, items }), scope);
    qs.forEach((q, n) => { assert.ok(isRight(q, right(q), items), `${scope} ${q.f} ${q.i}`); assert.ok(!isRight(q, null, items)); if (q.o) { assert.ok(q.o.length >= 3, scope); assert.equal(q.o.filter(o => isRight(q, o, items)).length, 1, `${scope} ${q.i}: one right answer`); } if (n) assert.notEqual(q.i, qs[n - 1].i, `${scope}: the same thing twice running`); });
    if (!scope.startsWith('line:')) assert.ok(new Set(qs.map(q => q.i)).size >= Math.min(pool.length, qs.length), `${scope}: everything comes up`);
    assert.ok(mix(scope, { typing: false }).every(q => !TYPED.includes(q.f)), scope);
  }
});
test('the mix changes, its length hardly does, and only a finished lesson can be raced', () => {
  const a = mix('N5-10/0'), b = mix('N5-10/0', { rnd: dice(99) }); assert.notDeepEqual(a, b); const par = qs => settle(qs, [], items, 'keys').par; assert.ok(Math.abs(par(a) / par(b) - 1) < .25);
  const ids = c.stations.find(s => s.id === 'N5-10').lessons[0], has = new Set(ids.slice(1)); assert.equal(poolOf('N5-10/0', c, id => has.has(id)), null); assert.deepEqual(poolOf('N5-10/0', c, id => has.has(id), id => id === ids[0]), ids.slice(1), 'a word added later doesn\'t shut it');
  for (const s of ['', 'N5-10', 'N5-10/99', 'N5-10/-1', 'nope/0', 'line:', 'line:N9', '/0', '__proto__/0']) assert.equal(poolOf(s, c, all), null, s); assert.equal(poolOf('line:N5', c, id => has.has(id) || id === ids[0]), null, 'a line needs three lessons');
});
test('par goes by length, kind and input', () => {
  const w = { id: 'a', kind: 'vocab', word: '猫', kana: 'ねこ', en: 'cat' }, x = [['a', w], ['b', { ...w, id: 'b', word: '犬', kana: 'いぬ', en: 'dog' }], ['d', { ...w, id: 'd', word: '鳥', kana: 'とり', en: 'bird' }]], m = new Map(x);
  assert.equal(parOf({ f: 'meaning', i: 'a', o: ['a', 'b', 'd'] }, m), 1400 + 120 + 210 + 500); assert.equal(parOf({ f: 'hear', i: 'a', o: ['a', 'b', 'd'] }, m), 1400 + 210 + 500); assert.equal(parOf({ f: 'choose', i: 'a', o: ['a', 'b', 'd'] }, m), 1400 + 105 + 216 + 500);
  assert.equal(parOf({ f: 'read', i: 'a' }, m, 'keys'), 1400 + 120 + 600 + 1000); assert.equal(parOf({ f: 'read', i: 'a' }, m, 'touch'), 1400 + 120 + 1200 + 1500); assert.equal(parOf({ f: 'write', i: 'a' }, m, 'keys'), 1400 + 105 + 600 + 1000);
});
test('exact cases: penalties, runs, limits and tiers', () => {
  const qs = mix('N5-10/0', { typing: false }), n = qs.length, par = qs.map(q => parOf(q, items)), sum = par.reduce((a, b) => a + b); let r = settle(qs, play(qs, 2000), items, 'keys');
  assert.equal(r.used, 2000 * n); assert.equal(r.bonus, par.slice(2).reduce((a, p) => a + Math.floor(Math.min(p / 10, 500)), 0)); assert.equal(r.final, r.used - r.bonus); assert.equal(r.longest, n); assert.equal(r.splits.at(-1), r.final); assert.equal(evenOf(r), Math.round(r.final * n * 5000 / sum));
  r = settle(qs, play(qs, 2000, [1]), items, 'keys'); assert.equal(r.added, par[1] * 2); assert.equal(r.longest, n - 2); assert.equal(r.right, n - 1);
  const slip = play(qs, 2000); slip[2].slip = true; r = settle(qs, slip, items, 'keys'); assert.equal(r.right, n); assert.equal(r.slips, 1); assert.equal(r.added, 0); assert.equal(r.longest, n - 3, 'a second go starts the run again');
  const at = (final, right = 10, pace = 1) => tierOf({ n: 10, used: 5000, par: 10000, final, right }, pace); assert.deepEqual([4000, 4001, 8000, 8001, 14000, 14001, 25000, 25001].map(f => at(f)), [3, 2, 2, 1, 1, 0, 0, -1]); assert.deepEqual([10, 9, 8, 7, 6].map(x => at(100, x)), [3, 2, 1, 0, -1]); assert.equal(at(8000, 10, 2), 3); assert.equal(at(6001, 10, 1.5), 2); assert.equal(tierOf({ n: 10, used: 2999, par: 10000, final: 1, right: 10 }), -1); assert.equal(limitOf(0, 10000, 1.5), 37500);
  for (const bad of [[], [{ ms: NaN, g: 5 }], [{ ms: -5, g: {} }], [{ ms: 1e12, g: 'x'.repeat(999) }], [{ ms: '9', g: ['a', 1] }]]) { const x = settle(qs, bad, items, 'keys'); assert.ok(Number.isInteger(x.final) && x.right === 0); }
});
test('a guess never beats knowing, whatever the question', () => {
  for (const scope of lessons.filter((_, n) => n % 5 === 0)) for (const q of mix(scope, { hear: true })) { const p = parOf(q, items), miss = q.o ? 1 - 1 / q.o.length : 1; assert.ok(300 + miss * 2 * p > p, `${scope} ${q.f}`); }
});
// People, described without looking at the par rule. Times vary from question to question.
const PEOPLE = { slow: { think: 2600, jp: 260, en: 60, tap: 900, kana: { keys: 1000, touch: 1300 }, know: .84 }, average: { think: 1300, jp: 130, en: 35, tap: 550, kana: { keys: 520, touch: 760 }, know: .93 }, fast: { think: 650, jp: 60, en: 18, tap: 320, kana: { keys: 260, touch: 400 }, know: .985 }, expert: { think: 420, jp: 40, en: 12, tap: 230, kana: { keys: 190, touch: 300 }, know: .998 } };
function takes(p, q, input, rnd) {
  const i = items.get(q.i), x = i.examples?.[q.e], face = i => i.word || i.phrase || i.char, back = /^(choose|sign|kpick)$/.test(q.f); let ms = p.think;
  if (q.f === 'gap') ms += len(plain(x.jp)) * p.jp + len(x.en) * p.en + p.tap; else if (q.f === 'order') ms += len(x.en) * p.en + tiles(x).length * (p.tap + p.jp * 2); else if (!q.o) ms += p.tap + (q.f === 'type' ? len(i.romaji) / 2 : len(i.kana)) * p.kana[input];
  else ms += (q.f === 'hear' ? 0 : back ? len(i.en || i.romaji) * p.en : len(face(i)) * p.jp) + q.o.map(o => items.get(o)).reduce((n, o) => n + (back ? len(face(o)) * p.jp : len(o.en || o.romaji) * p.en), 0) * .6 + p.tap;
  return Math.round(ms * Math.exp(.28 * Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.283 * rnd())));
}
test('slow, average and fast learners each have a tier to aim for, on a keyboard and on a phone', () => {
  const rnd = dice(3), share = (who, input, pace = 1) => { const t = [0, 0, 0, 0, 0], n = 250; for (let k = 0; k < n; k++) { const qs = mix(lessons[rnd() * lessons.length | 0], { rnd, hear: k % 2 === 0 }); t[tierOf(settle(qs, qs.map(q => ({ g: rnd() < PEOPLE[who].know ? right(q) : null, ms: takes(PEOPLE[who], q, input, rnd) })), items, input), pace) + 1]++; } return at => t.slice(at + 1).reduce((a, b) => a + b) / n; };
  for (const input of ['keys', 'touch']) {
    const slow = share('slow', input), mid = share('average', input), fast = share('fast', input), ace = share('expert', input);
    assert.ok(slow(0) > .75, `slow: ${slow(0)}`); assert.ok(slow(2) < .01); assert.ok(mid(1) > .75 && mid(3) < .01, `average: ${mid(1)}`); assert.ok(fast(2) > .85 && fast(3) < .45, `fast: ${fast(2)} ${fast(3)}`); assert.ok(ace(3) > .85, `expert: ${ace(3)}`); assert.ok(share('slow', input, 2)(1) > .3, 'double time helps');
  }
  let lucky = 0; for (let k = 0; k < 1000; k++) { const qs = mix(lessons[k % lessons.length], { rnd, typing: false }); if (tierOf(settle(qs, qs.map(q => ({ g: q.o ? q.o[rnd() * q.o.length | 0] : null, ms: 500 })), items, 'keys')) >= 0) lucky++; } assert.ok(lucky < 15, `${lucky} of 1000 guessers`);
});
// The rest of the clock is tested in clock.test.js. A race also changes trains on the way, and adds time for a miss.
test('the clock can change trains on the way, and reminds again for each', () => {
  let t = 0, tick, ended = 0; const said = [], k = makeClock({ limit: 60000, every: 200, now: () => t, tick: f => (tick = f, 1), untick() {}, marks: [30000, 10000], say: (_, left) => said.push(left), onEnd: () => ended++ }), go = ms => { for (let n = 0; n < ms; n += 200) { t += 200; tick(); } };
  k.start(); go(30000); assert.deepEqual(said, [30000]); k.hold('between'); k.set(k.used() + 21000); assert.deepEqual(said, [30000, 9000], 'a miss can bring a reminder on'); k.release('between'); go(9000); assert.equal(ended, 1); go(5000); assert.equal(ended, 1);
  k.setLimit(85000); assert.equal(k.left(), 20000); go(10000); assert.deepEqual(said, [30000, 9000, 10000], '30 seconds had gone by already'); go(10000); assert.equal(ended, 2); k.setLimit(null); go(60000); assert.equal(ended, 2); assert.equal(k.left(), null); assert.equal(k.used(), 145000);
});

// ---- the server ----
async function app(t) { const a = createApp({ dataDir: ':memory:', allowSignup: true }); await new Promise(r => a.server.listen(0, '127.0.0.1', r)); t.after(() => { a.server.close(); a.server.closeAllConnections(); a.db.close(); }); return Object.assign(a, { async join(name) { let cookie = ''; const call = async (m, p, b) => { const r = await fetch(`http://127.0.0.1:${a.server.address().port}/api/${p}`, { method: m, headers: { cookie, ...(b && { 'content-type': 'application/json' }) }, body: b && JSON.stringify(b) }), s = r.headers.get('set-cookie'); if (s) cookie = s.split(';')[0]; return { status: r.status, ...(await r.json()) }; }, me = { get: p => call('GET', p), post: (p, b = {}) => call('POST', p, b) }; assert.equal((await me.post('signup', { name, salt: K('s').slice(0, 32), key: K('k'), recovery: K('r') })).status, 200); return me; } }); }
const S1 = 'N5-01/0', IDS = c.stations.find(s => s.id === 'N5-01').items, today = (o = 0) => new Date(Date.now() + o * 864e5).toISOString().slice(0, 10), answers = (qs, ms, wrong) => play(qs, ms, wrong);
const race = async (me, a, { ms = 900, wrong, scope = S1, clock = 'on', wait = 12000, ...o } = {}) => { const s = await me.post('express/start', { scope, typing: false, ...o }); assert.equal(s.status, 200, s.error); a.db.prepare('UPDATE express_runs SET started=started-? WHERE id=?').run(wait, s.id); return me.post('express/finish', { id: s.id, answers: answers(s.questions, ms, wrong), clock, day: today() }); };

test('the server marks a run itself, and gives each reward once', async t => {
  const a = await app(t), me = await a.join('Ada'); assert.equal((await me.post('express/start', { scope: S1 })).status, 400); await me.post('known', { items: IDS });
  const one = await race(me, a); assert.equal(one.tier, 3); assert.equal(one.points, 5 + 5 + 10 + 15 + 3); assert.deepEqual(one.stamps, ['rapid', 'express', 'limited', 'bullet', 'clean']); for (const k of one.stamps) assert.ok(one.newStamps.some(s => s.id === 's:express:' + k), `${k} goes in the stamp book`); assert.equal(one.wallet.points, 10 + 38); assert.deepEqual(one.express[S1], { tier: 3, final: one.final, even: one.even, runs: 1 }); assert.ok(one.wallet.taps.includes(today()), 'racing counts as studying');
  const s = await me.post('express/start', { scope: S1 }); assert.deepEqual(s.ghost.splits, one.splits);
  for (const [n, p] of [[2, 3], [3, 3], [4, 0], [5, 0]]) { const r = await race(me, a, { ms: 900 - n * 40 }); assert.equal(r.points, p, 'run ' + n); assert.equal(r.beat, true); assert.deepEqual(r.stamps, n === 2 ? ['ghost'] : []); }
  const miss = await race(me, a, { ms: 900, wrong: [0, 1, 2, 3, 4, 5] }); assert.equal(miss.tier, -1); assert.equal(miss.best.tier, 3, 'a worse run takes nothing away'); const calm = await race(me, a, { clock: 'off', ms: 30000 }); assert.equal(calm.timed, false); assert.equal(calm.tier, -1); assert.equal(calm.even, null); assert.deepEqual(calm.stamps, ['calm']);
  const st = await me.get('state'); assert.deepEqual(Object.keys(st.scenes.express).sort(), ['bullet', 'calm', 'clean', 'express', 'ghost', 'limited', 'rapid']); assert.ok(Object.keys(st.scenes.express).every(k => STAMPS.includes(k))); assert.equal((await me.get('export')).express.length, 1); assert.equal((await me.post('scenes', { id: 'express', ending: 'bullet' })).status, 404, 'a stamp can\'t just be asked for');
});
test('claims the server can check are checked', async t => {
  const a = await app(t), me = await a.join('Bo'); await me.post('known', { items: IDS }); const s = await me.post('express/start', { scope: S1, typing: false, pace: 2 }), good = { id: s.id, answers: answers(s.questions, 900), clock: 'on', day: today() };
  const r = await me.post('express/finish', { ...good, tier: 3, right: 99, final: 1, points: 1e6 }); assert.equal(r.right, s.questions.length); assert.notEqual(r.final, 1); assert.deepEqual((await me.post('express/finish', { ...good, answers: [] })).marks, r.marks, 'sent again, the first answer stands');
  assert.equal((await race(me, a, { ms: 50 })).timed, false, 'faster than anybody can read'); assert.equal((await me.post('express/finish', { id: 'zz', answers: [] })).status, 410); assert.equal((await me.post('express/finish', { id: {} })).status, 400);
  const other = await a.join('Cy'); assert.equal((await other.post('express/finish', good)).status, 410, 'someone else\'s run'); const lone = { scope: S1, questions: s.questions, input: 'keys', pace: 1 };
  const off = await me.post('express/finish', { ...good, id: 'offline1', run: lone }); assert.equal(off.status, 200); assert.equal(off.tier, 3); for (const bad of [{ ...lone, questions: [] }, { ...lone, questions: s.questions.map(() => s.questions[0]) }, { ...lone, pace: 50 }, { ...lone, input: 'x' }, { ...lone, questions: s.questions.map(q => ({ ...q, o: [q.i, q.i, q.i] })) }, { ...lone, questions: s.questions.map(() => null) }]) assert.equal((await me.post('express/finish', { ...good, id: 'bad', run: bad })).status, 410);
});
test('the leaderboard is only for people who joined, and shows a name and a time', async t => {
  const a = await app(t), [x, y, z] = [await a.join('Xi'), await a.join('Yu'), await a.join('Zed')]; for (const p of [x, y, z]) await p.post('known', { items: IDS }); const at = 'express/board?scope=' + S1;
  await race(x, a, { ms: 1200 }); await race(y, a, { ms: 1000 }); await race(z, a, { ms: 800 }); assert.deepEqual(await x.get(at), { status: 200, joined: false, rows: [] });
  await x.post('settings', { expressBoard: true }); assert.deepEqual((await x.get(at)).rows.map(r => r.name), ['Xi']); await y.post('settings', { expressBoard: true }); const b = (await x.get(at)).rows; assert.deepEqual(b.map(r => r.name), ['Yu', 'Xi']); assert.deepEqual(Object.keys(b[0]).sort(), ['name', 'place', 'time']); assert.equal(b[1].you, true); assert.ok(!JSON.stringify(await x.get('state')).includes('Yu'));
  await y.post('settings', { expressBoard: false }); assert.deepEqual((await x.get(at)).rows.map(r => r.name), ['Xi'], 'leaving works at once'); assert.equal((await y.get(at)).joined, false);
  await race(z, a, { ms: 700, wait: 900000 }); await z.post('settings', { expressBoard: true }); const zt = (await x.get(at)).rows.find(r => r.name === 'Zed').time, zb = (await z.get('state')).express[S1].even; assert.ok(zt > zb, 'a run with a long pause is a best time, but not for the board');
  a.db.prepare("DELETE FROM users WHERE name='Zed'").run(); assert.ok(!(await x.get(at)).rows.some(r => r.name === 'Zed'));
});
test('a clock that jumps, two tabs, and a connection lost halfway', async t => {
  const a = await app(t), me = await a.join('Di'); await me.post('known', { items: IDS }); const r = await race(me, a, { wait: -7200000 }); assert.equal(r.status, 200); assert.equal(r.tier, 3, 'the server\'s clock went back two hours and the run still counts'); assert.equal(a.db.prepare('SELECT board FROM express').get().board, null, 'but not for the board');
  const [p, q] = [await me.post('express/start', { scope: S1, typing: false }), await me.post('express/start', { scope: S1, typing: false })], send = s => me.post('express/finish', { id: s.id, answers: answers(s.questions, 900), clock: 'on', day: today() }); const [v, w] = await Promise.all([send(q), send(p)]); assert.ok(v.id === q.id && w.id === p.id); assert.equal((await me.get('state')).express[S1].runs, 3);
  const s = await me.post('express/start', { scope: S1, typing: false }); a.db.prepare('UPDATE express_runs SET started=started-86400000 WHERE id=?').run(s.id); assert.equal((await send(s)).tier, 3, 'sent in a day later'); for (let n = 0; n < 12; n++) await me.post('express/start', { scope: S1 }); assert.ok(a.db.prepare('SELECT count(*) n FROM express_runs WHERE result=?').get('null').n <= 7);
});
test('reviews and points for reviews stay as they were', () => { const w = { kind: 'vocab' }; assert.equal(skillOf({ f: 'choose' }, w), 'produce'); assert.equal(skillOf({ f: 'meaning' }, w), 'recognise'); assert.equal(skillOf({ f: 'sign' }, { kind: 'kana' }), 'recognise'); assert.equal(TIERS.length, 4); assert.equal(typeof decide, 'function'); });
