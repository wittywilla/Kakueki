import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto'; import { mkdtempSync, readFileSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { createApp } from '../server/index.js'; import { addProgress, DEMO_BYTES, noteOf, progressFile, readProgress, undoProgress } from '../server/progress-file.js'; import { combine, nothing, pointsOf, readBackup } from '../server/carried.js'; import { applyMoves } from '../server/course.js';
const DAY = 86400000, NOW = Date.parse('2027-01-10T12:00:00Z'), K = s => createHash('sha256').update(s).digest('hex'), fail = (m, code) => Object.assign(new Error(m), { code }), clone = x => structuredClone(x);
const card = (item, s, reps, o) => ({ item, skill: 'recognise', s, d: 5, last: NOW - DAY, due: NOW + DAY, reps, lapses: 0, rating: 3, ...o }), empty = () => ({ cards: [], writing: [], journeys: [], scenes: [], settings: {} });
const file = o => ({ app: 'Kakueki', format: 1, from: 'demo', exported: '2027-01-09T10:00:00.000Z', settings: {}, cards: [], reviews: [], journeys: [], exams: [], scenes: {}, writing: [], wallet: [], ...o }), read = (o, most) => readProgress(typeof o === 'string' ? o : JSON.stringify(file(o)), fail, most);
const KINDS = { a: 'vocab', b: 'vocab', c: 'vocab', か: 'kana' }, course = { kind: id => (Object.hasOwn(KINDS, id) ? KINDS[id] : undefined), story: id => id === 'st', ending: (id, e) => id === 'q' && ['won', 'lost'].includes(e), stops: [{ id: 's1', line: 'N5', items: ['a', 'b'] }, { id: 's2', line: 'KANA', items: ['か'] }] };
const after = (mine, add) => { const m = clone(mine), key = { cards: r => r.item + r.skill, writing: r => r.item, journeys: r => r.id, scenes: r => r.id + r.ending }; for (const n of Object.keys(key)) m[n] = [...new Map([...m[n], ...add.put[n]].map(r => [key[n](r), r])).values()]; Object.assign(m.settings, add.settings); return m; };
async function open(t, o = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'kk-load-')), app = createApp({ dataDir: dir, allowSignup: true, ...o }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); const at = `http://127.0.0.1:${app.server.address().port}`;
  t.after(() => { app.server.close(); app.server.closeAllConnections(); app.db.close(); rmSync(dir, { recursive: true, force: true }); });
  return { app, who: async name => { let cookie = ''; const ask = async (path, body) => { const r = await fetch(`${at}/api/${path}`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && (typeof body === 'string' ? body : JSON.stringify(body)) }), c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; return { status: r.status, body: await r.json() }; }; if (name) assert.equal((await ask('signup', { name, salt: K(name).slice(0, 32), key: K(name), recovery: K(name + 'r') })).status, 200); return ask; } };
}
const state = async ask => { const { now, progress, ...s } = (await ask('state')).body; return s; };

test('the examples every server must agree on', () => {
  for (const x of JSON.parse(readFileSync(new URL('progress-file.json', import.meta.url), 'utf8')).examples) {
    const text = x.text ?? JSON.stringify({ ...file({}), ...x.file }); if (x.refused) { assert.throws(() => read(text), e => e.code === x.refused, x.name); continue; }
    const mine = { ...empty(), ...x.mine }, got = read(text), o = { now: x.now, moves: new Map(x.moves || []) }, add = addProgress(mine, got, course, o); assert.deepEqual(JSON.parse(JSON.stringify({ put: add.put, settings: add.settings, marks: add.marks, summary: add.summary })), x.out, x.name);
    const again = addProgress(after(mine, add), got, course, o); assert.equal(again.summary.changes, false, x.name + ', twice'); assert.ok(Object.values(again.put).every(l => !l.length));
  }
});
test('broken, edited, newer and unrelated files are refused, each with its own reason', () => {
  const why = (o, most) => { try { read(o, most); } catch (e) { return e.code; } return 'fine'; }, c = o => ({ cards: [card('a', 5, 2, o)] });
  for (const o of ['', 'hello', '[]', 'null', '7', '{}', '{"app":"Other"}', '{"format":1,"name":"<b>"}']) assert.equal(why(o), 'other', o); assert.throws(() => readProgress({ cards: [] }, fail), { code: 'other' }); assert.throws(() => readProgress(undefined, fail), { code: 'other' });
  assert.equal(why(JSON.stringify(file({})).slice(0, -3)), 'damaged'); assert.equal(why({ format: 2 }), 'newer'); assert.equal(why({ format: '1' }), 'damaged'); assert.equal(why({ format: -1 }), 'damaged');
  for (const o of [{ s: '5' }, { s: 0 }, { s: -3 }, { s: 1e9 }, { s: null }, { d: 11 }, { d: 0 }, { last: 'yesterday' }, { last: -5 }, { last: 1e300 }, { due: null }, { reps: 0 }, { reps: 1.5 }, { reps: 1e7 }, { lapses: 9 }, { rating: 5 }, { rating: 0 }, { skill: 'magic' }, { item: '' }, { item: 7 }, { item: 'x'.repeat(201) }, { item: ['a'] }]) assert.equal(why(c(o)), 'damaged', JSON.stringify(o));
  for (const o of [{ cards: 'x' }, { cards: [null] }, { cards: [card('a', 5, 2), card('a', 6, 3)] }, { settings: [] }, { settings: null }, { scenes: [] }, { scenes: { q: 1 } }, { scenes: { q: { won: -1 } } }, { scenes: { q: { won: '1' } } }, { writing: [{ item: 'か', stage: 4, clean: 0, tries: 1, ts: NOW }] }, { journeys: [{ id: 'st', best: 100, total: 5, times: 1, last: NOW }] }, { reviews: {} }, { wallet: 'x' }, { exams: 5 }, { brought: [1] }]) assert.equal(why(o), 'damaged', JSON.stringify(o).slice(0, 80));
  assert.equal(why('{"cards":' + '['.repeat(1e6) + ']'.repeat(1e6) + '}'), 'damaged', 'nested very deeply'); assert.equal(why('{"app":"' + '['.repeat(50) + '\\"[[","cards":[],"settings":{}}'), 'damaged', 'brackets in text don\'t count, but the rest is still looked at'); assert.equal(why({ settings: { note: '[[[[[[[[[[[[[[[[\\"{{{{' } }), 'fine');
  assert.equal(why(JSON.stringify(file({})) + ' '.repeat(DEMO_BYTES), DEMO_BYTES), 'big'); assert.equal(why({ settings: { x: 'あ'.repeat(2e6) } }, DEMO_BYTES), 'big', 'measured in bytes'); assert.equal(why({ cards: Array.from({ length: 60001 }, (_, i) => card('v' + i, 5, 2)) }), 'big');
});
test('a file never takes anything away, whatever is in it', () => {
  let seed = 11; const rnd = n => (seed = (seed * 16807) % 2147483647) % n, some = (l, f) => l.filter(() => rnd(3)).map(f), side = () => ({ cards: ['a', 'b', 'c'].flatMap(i => some(['recognise', 'produce'], skill => card(i, [20, 3, 9, 40][rnd(4)], 1 + rnd(5), { skill, rating: 1 + rnd(4) }))), writing: some(['か'], item => ({ item, stage: rnd(4), clean: rnd(9), tries: rnd(9), ts: NOW - rnd(1e6) })), journeys: some(['st', 'gone'], id => ({ id, best: rnd(9), total: 5, times: 1 + rnd(3), last: NOW })) });
  for (let i = 0; i < 400; i++) {
    const mine = { ...side(), scenes: rnd(2) ? [{ id: 'q', ending: 'won', times: 3, last: 5 }] : [], settings: rnd(2) ? { line: 'KANA' } : {} }, got = read({ ...side(), scenes: { q: { won: 9, lost: 1 }, constructor: { won: 1 } }, settings: { line: 'N5' } }), add = addProgress(mine, got, course, { now: NOW }), end = after(mine, add);
    for (const n of ['cards', 'writing', 'journeys', 'scenes']) for (const r of mine[n]) { const e = end[n].find(x => x.item === r.item && x.skill === r.skill && x.id === r.id && x.ending === r.ending); assert.ok(e); if (n === 'writing') assert.ok(e.stage >= r.stage && e.tries >= r.tries); else if (n !== 'cards') assert.deepEqual(e, r); else if (!(r.reps === 1 && r.s >= 20)) assert.ok(e.s >= r.s && e.reps >= r.reps); }
    if (mine.settings.line) assert.equal(end.settings.line, 'KANA'); assert.equal(addProgress(end, got, course, { now: NOW }).summary.changes, false);
    const back = undoProgress(end, noteOf('x', NOW, add)), left = Object.fromEntries(Object.entries(back.drop).map(([n, rows]) => [n, end[n].filter(r => !rows.includes(r)).map(r => mine[n].find(m => back.put[n].includes(m) && m.item === r.item && m.skill === r.skill) || r)])); const flat = m => Object.fromEntries(['cards', 'writing', 'journeys', 'scenes'].map(n => [n, m[n].map(r => JSON.stringify(r)).sort()])); assert.deepEqual(flat(left), flat(mine)); assert.deepEqual(back.settings, mine.settings); assert.equal(back.stay, 0);
  }
});
test('the file the demo saves holds learning and nothing else', () => {
  const f = progressFile({ version: 'demo', settings: { level: 'N5', theme: 'dark', hat: 'crown', vox: 3, name: 'Guest' }, cards: [card('a', 5, 2)], writing: [], journeys: [], scenes: {} }, NOW); assert.deepEqual(Object.keys(f).sort(), ['app', 'cards', 'exams', 'exported', 'format', 'from', 'journeys', 'reviews', 'scenes', 'settings', 'version', 'wallet', 'writing']); assert.deepEqual(f.settings, { level: 'N5' }); assert.equal(readBackup(JSON.stringify(f), fail).rows.cards.length, 1, 'Restore my data can read it too');
});
test('the first demos\' own files still load', () => {
  const old = { cards: { 'a\nrecognise': card('a', 5, 2) }, reviews: [[NOW, 1, 3], [NOW, 0, 3]], wallet: { 'tap:2027-01-09': 10, 'buy:bow': -60 }, journeys: { st: { best: 3, total: 4, times: 1 } }, scenes: { q: { won: 2 } }, writing: { か: { stage: 2, clean: 1, tries: 4, ts: NOW } }, exams: [{ id: 1, level: 'N5' }], settings: { tour: true, level: 'N5', line: 'KANA', course: 4 } };
  const { summary, settings } = addProgress(empty(), read(JSON.stringify(old)), course, { now: NOW }); assert.deepEqual(summary.new, { words: 1, writing: 1, stories: 2 }); assert.deepEqual(summary.left, { words: 0, writing: 0, stories: 0, answers: 2, tests: 1, shop: false }); assert.equal(summary.from, 'demo'); assert.deepEqual(settings, { level: 'N5', line: 'KANA' });
  for (const bad of [{ ...old, cards: { x: 5 } }, { ...old, writing: { か: 'x' } }, { ...old, journeys: { st: { best: 'x' } } }]) assert.throws(() => read(JSON.stringify(bad)), { code: 'damaged' });
});

test('loading into a server: a look first, then once, with nothing to win, and undone again', async t => {
  const { app, who } = await open(t), a = await who('Owner'), c = app.content, st = c.stations.find(s => s.line === 'N5'), kana = c.items.find(i => i.kind === 'kana').id, story = c.journeys[0].id, talk = c.spoken.talks[0].id, now = Date.now(), at = o => ({ last: now - DAY, due: now + DAY, ...o });
  const text = JSON.stringify(file({ settings: { level: 'N5', line: 'EK', theme: 'dark', hat: 'crown', start: '<img src=x>' }, cards: [...st.items.map(i => card(i, 6, 3, at())), card('v:no such word', 5, 2, at()), card('<img src=x onerror=alert(1)>', 5, 2, at())], writing: [{ item: kana, stage: 3, clean: 2, tries: 9, ts: now }], journeys: [{ id: story, best: 4, total: 5, times: 2, last: now }, { id: '__proto__', best: 1, total: 1, times: 1, last: now }], scenes: JSON.parse(`{"${talk}":{"done":3},"nope":{"done":1}}`),
    reviews: [{ id: 'x' }, { id: 'y' }], exams: [{ level: 'N1' }], wallet: [{ key: 'tap:2026-01-01' }, { key: 'buy:crown' }] }));
  const was = await state(a), look = (await a('load', { file: text, check: true })).body; assert.deepEqual(look.new, { words: st.items.length, writing: 1, stories: 2 }); assert.deepEqual(look.left, { words: 2, writing: 0, stories: 2, answers: 2, tests: 1, shop: true }); assert.ok(look.stops.after > look.stops.before); assert.deepEqual(await state(a), was, 'looking changes nothing'); assert.ok(!JSON.stringify(look).includes('<img'));
  assert.equal((await a('load', { file: text })).status, 400); let r = await a('load', { id: 'load-test-1', file: text }); assert.equal(r.status, 200); assert.equal(r.body.last.id, 'load-test-1'); const s = await state(a);
  assert.equal(s.cards.length, st.items.length); assert.deepEqual(s.wallet, was.wallet, 'no points, days or gifts'); assert.deepEqual([s.reviews, s.exams, s.recall], [was.reviews, was.exams, was.recall]); assert.deepEqual(s.settings, { ...was.settings, level: 'N5', line: 'EK' }); assert.equal(s.writing[kana].stage, 3); assert.equal(s.journeys[story].best, 4); assert.equal(s.scenes[talk].done, 3);
  assert.equal((await a('load', { id: 'load-test-1', file: text })).body.again, true); r = await a('load', { id: 'load-test-2', file: text }); assert.equal(r.body.summary.changes, false); assert.equal(r.body.last.id, 'load-test-1', 'nothing new to undo'); assert.deepEqual(await state(a), s);
  // Taken to another server, it still gives no points.
  const other = await (await open(t)).who('Other'); await other('join', { id: 'join-load-1', how: 'combine', file: JSON.stringify((await a('export')).body) }); assert.equal((await state(other)).wallet.points, 0); assert.equal((await other('export')).body.brought.length, 3);
  // Doing it here earns it, once.
  await a('journeys', { id: story, score: 1, total: 5 }); await a('scenes', { id: talk, ending: 'done' }); let now2 = await state(a); assert.equal(now2.wallet.points, 30 + 15); assert.equal(now2.journeys[story].best, 4); assert.deepEqual((await a('export')).body.brought, ['w:' + kana]);
  // Undo takes back only what the file brought and nobody has touched since.
  await a('reviews', { reviews: [{ id: 'r1', item: st.items[0], skill: 'recognise', rating: 3, ts: Date.now() }] }); assert.equal((await a('load/undo', { id: 'other-one' })).status, 404); r = await a('load/undo', { id: 'load-test-1' }); assert.equal(r.body.stayed, 3); assert.equal(r.body.last, null); now2 = await state(a); assert.deepEqual(now2.cards.map(x => x.item), [st.items[0]]); assert.deepEqual(Object.keys(now2.journeys), [story]); assert.equal(now2.writing[kana], undefined); assert.equal(now2.settings.line, undefined); assert.equal((await a('export')).body.brought, undefined); assert.equal((await a('load/undo', { id: 'load-test-1' })).status, 404);
  assert.equal(({}).done, undefined); assert.equal(({}).won, undefined);
});
test('a server\'s own export loads into another account, and everyone sees only their own', async t => {
  const { app, who } = await open(t), a = await who('Ann'), b = await who('Ben'), w = app.content.items.filter(i => i.kind === 'vocab').slice(0, 30).map(i => i.id); await a('reviews', { reviews: w.map((item, i) => ({ id: 'r' + i, item, skill: 'recognise', rating: 3, ts: Date.now() })), day: new Date().toISOString().slice(0, 10), zone: 0 });
  const text = JSON.stringify((await a('export')).body); assert.equal((await b('load', { id: 'from-ann-1', file: text })).body.summary.from, 'kakueki'); const s = await state(b); assert.equal(s.cards.length, 30); assert.equal(s.wallet.points, 0); assert.deepEqual((await a('load')).body, { last: null }); assert.equal((await a('load/undo', { id: 'from-ann-1' })).status, 404); assert.equal((await (await who())('load', { file: text, check: true })).status, 401);
});
test('huge files, and too many tries, are turned away without harm', async t => {
  const { who } = await open(t), a = await who('Owner'); let r = await a('load', { file: 'x'.repeat(32.1e6), check: true }); assert.equal(r.status, 400); assert.match(r.body.error, /too big/);
  for (let i = 0; i < 59; i++) assert.equal((await a('load', { file: '', check: true })).status, 400); r = await a('load', { file: '', check: true }); assert.equal(r.status, 429); assert.match(r.body.error, /Wait an hour/); assert.equal((await state(a)).cards.length, 0);
  // Bigger than any request may be: the server hangs up, or says why first.
  r = await a('load', { file: 'x'.repeat(41e6), check: true }).catch(() => ({ status: 413 })); assert.equal(r.status, 413);
});
test('a name in a file can\'t reach into the server\'s own code', async t => {
  const { who } = await open(t), a = await who('Owner'), text = JSON.stringify(file({})).replace('"scenes":{}', '"scenes":{"__proto__":{"polluted":1},"constructor":{"polluted":1}}'); await a('join', { id: 'proto-test-1', how: 'combine', file: text }); assert.equal((await a('state')).status, 200); await a('load', { id: 'proto-test-2', file: text }); assert.equal(({}).polluted, undefined); assert.equal(Object.polluted, undefined);
});
test('a renamed story stays marked, and one that\'s done on either side counts', async t => {
  const { app, who } = await open(t), a = await who('Owner'); app.db.exec("INSERT INTO journeys VALUES(1,'old',1,1,1,1); INSERT INTO brought VALUES(1,'j:old'); INSERT INTO scenes VALUES(1,'qa','won',1,1); INSERT INTO brought VALUES(1,'s:qa:won')"); applyMoves(app.db, new Map([['j:old', 'j:new'], ['s:qa', 's:qb']]), ':memory:'); assert.deepEqual(app.db.prepare('SELECT mark FROM brought ORDER BY mark').all().map(r => r.mark), ['j:new', 's:qb:won']); assert.equal((await state(a)).wallet.points, 0);
  const j = [{ id: 'st', best: 1, total: 1, times: 1, last: NOW }], side = brought => readBackup(JSON.stringify(file({ journeys: j, ...(brought && { brought }) })), fail), put = (x, y) => combine(combine(nothing(), x, { now: NOW }), y, { now: NOW }), m = ['j:st']; assert.deepEqual([put(side(m), side(m)), put(side(m), side()), put(side(), side(m))].map(o => [o.brought, pointsOf(o)]), [[m, 0], [[], 30], [[], 30]]);
});

test('the place to start comes along as the first item of a stop, never as a stop\'s own id', async t => {
  const { app, who } = await open(t), c = app.content, st = c.stations.filter(s => s.line === 'N5')[3], now = Date.now(), cards = [card(st.items[0], 5, 2, { last: now - DAY, due: now + DAY })];
  for (const [name, start, want] of [['One', st.items[0], st.items[0]], ['Two', st.id, undefined], ['Three', 'nowhere', undefined], ['Four', 7, undefined]]) {
    const a = await who(name); assert.equal((await a('load', { id: 'start-test-1', file: JSON.stringify(file({ settings: { line: 'N5', start }, cards })) })).status, 200); assert.equal((await state(a)).settings.start, want, name);
    await a('load/undo', { id: 'start-test-1' }); assert.equal((await state(a)).settings.start, undefined);
  }
});
test('what a file brings gives no stamp, until it\'s done here', async t => {
  const { who } = await open(t), ask = await who('Mina'), stamps = async () => Object.keys((await ask('state')).body.stamps), day = new Date().toISOString().slice(0, 10), ids = [1, 2, 3, 4].map(i => `a-hello-mike-${i}`);
  const text = JSON.stringify(file({ scenes: Object.fromEntries(ids.map(id => [id, { good: 1 }])), stamps: [{ id: 's:series:hello-mike', ts: 5 }] })); assert.equal((await ask('load', { id: 'stamps-load-1', file: text })).status, 200); assert.ok((await ask('state')).body.scenes[ids[0]]?.good, 'the file was taken in');
  assert.deepEqual((await stamps()).filter(i => i.startsWith('s:')), []);
  for (const [i, id] of ids.entries()) { const got = (await ask('scenes', { id, ending: 'good', day })).body.newStamps.map(s => s.id); assert.ok(got.includes('s:' + id), id); assert.equal(got.includes('s:series:hello-mike'), i === 3, 'the rare one waits for all four'); }
});
