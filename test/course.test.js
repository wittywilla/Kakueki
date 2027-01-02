import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, appendFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadContent, CONTENT } from '../server/content.js';
import { applyMoves, problems, compare, parseMoves, readMoves, readRelease } from '../server/course.js';
import { createApp } from '../server/index.js'; import { openDb } from '../server/db.js';
import { stopsOf, begin, answer, nextStopToAsk, verdict, settled } from '../client/placement.js';
// The games module expects a browser; these stand-ins are enough to load it.
globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.Audio ??= class {}; globalThis.document ??= { addEventListener() {}, documentElement: { dataset: {} } }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { choicesAt } = await import('../client/stops.js');
const content = loadContent('/nonexistent');

test('the shipped course is sound and nobody loses progress', () => {
  const moves = readMoves(CONTENT); assert.deepEqual(problems(content, moves), []);
  assert.deepEqual(compare(content, readRelease(CONTENT).lock, moves).lost, []);
});
test('moves are followed to the end, and circles are refused', () => {
  assert.equal(parseMoves('// note\na -> b\nb -> c').get('a'), 'c'); assert.throws(() => parseMoves('a -> b\nb -> a')); assert.throws(() => parseMoves('a b'));
});
test('every stop offers at least four things: reading, interacting and playing', () => {
  for (const s of content.stations) { const c = choicesAt(content, s); assert.ok(new Set(c.map(x => x.id)).size >= 4, s.id); for (const t of ['Read', 'Interact', 'Play']) assert.ok(c.some(x => x.type === t), `${s.id} ${t}`); }
});
test('a stop brings its own words back in other reading and listening', async () => {
  const { moreAt } = await import('../client/stops.js'), { pieces } = await import('../client/again.js'), { out } = pieces(content), n = {};
  for (const s of content.stations.filter(x => /^N\d$/.test(x.line))) {
    const here = choicesAt(content, s), more = moreAt(content, s, here), words = new Set(s.items.map(id => content.items.find(i => i.id === id)).map(i => i.word)); assert.ok(here.some(c => c.about === 'Newspaper') && here.some(c => c.about === 'Ekimae Radio'), s.id);
    for (const m of more) { assert.ok(!here.some(c => c.id === m.id) && out.some(p => p.id === m.id), m.id); assert.ok(m.words.length && m.words.every(w => words.has(w)), m.id); } const l = (n[s.line] ??= [0, 0]); l[0]++; if (more.length >= (s.line === 'N1' ? 1 : 2)) l[1]++;
    if (s.line < 'N4') assert.ok(here.some(c => c.name === 'News in brief') && here.some(c => c.about.startsWith('Conversation')), s.id);
  }
  for (const l in n) assert.ok(n[l][1] / n[l][0] > (l === 'N1' ? .4 : .8), `${l}: only ${n[l][1]} of ${n[l][0]} stops have somewhere else to meet their words`);
});
test('a rename keeps history, new words do not reopen a stop, and a broken edit is refused', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kk-')), course = join(dir, 'content'), data = join(dir, 'data'); cpSync(CONTENT, course, { recursive: true });
  const app = createApp({ dataDir: data, contentDir: course }), { db } = app, w = app.content.items.find(i => i.kind === 'vocab' && i.level === 'N5'), file = join(course, 'vocab-n5.txt'), before = readFileSync(file, 'utf8');
  db.prepare("INSERT INTO users(name,pass,created) VALUES('t','x:y',0)").run(); db.prepare("INSERT INTO cards VALUES(1,?,'recognise',30,5,0,0,3,0,3)").run(w.id); db.prepare("INSERT INTO reviews VALUES('r1',1,?,'recognise',3,1,null,'t')").run(w.id);
  const line = before.split('\n').find(l => l.startsWith(`${w.word}|${w.kana}|`)), renamed = line.replace(w.word + '|', w.word + 'ー|'), id = `v:${w.word}ー:${w.kana}`;
  writeFileSync(file, before.replace(line, renamed + '\nテスト語|てすとご|n|made-up test word')); writeFileSync(join(course, 'moves.txt'), `${w.id} -> ${id}\n`); app.refresh();
  assert.equal(db.prepare('SELECT s FROM cards WHERE item=?').get(id).s, 30); assert.equal(db.prepare('SELECT count(*) n FROM reviews WHERE item=?').get(id).n, 1); assert.equal(db.prepare('SELECT count(*) n FROM cards WHERE item=?').get(w.id).n, 0);
  assert.equal(readdirSync(join(data, 'backups')).length, 1); assert.equal(app.content.course.since['v:テスト語:てすとご'], JSON.parse(readFileSync(join(course, 'course.json'), 'utf8')).versions.at(-1).version + 1, 'new words belong to the release after the latest');
  const good = app.content.etag; const err = console.error; console.error = () => {};
  appendFileSync(file, '\nこわれた|こわれた\n'); app.refresh(); assert.equal(app.content.etag, good, 'the last good course stays up'); db.close();
  const again = createApp({ dataDir: data, contentDir: course }); assert.equal(again.content.etag, good, 'also after a restart'); again.db.close(); console.error = err;
});
test('words that shift between stops wait there as new; a renamed stop does not', async () => {
  const { arrivals } = await import('../server/course.js'), st = (name, ...items) => ({ line: 'N5', name, items }), was = { lock: new Map(['a', 'b', 'c', 'd', 'e'].map(x => [x, 1])), stops: new Map([['a', 'N5/One'], ['b', 'N5/One'], ['c', 'N5/Two'], ['d', 'N5/Two'], ['e', 'N5/Two']]) };
  assert.deepEqual(Object.fromEntries(arrivals([st('Uno', 'a', 'b', 'c'), st('Two', 'd', 'e', 'f')], was, new Map(), 2)), { a: 1, b: 1, c: 2, d: 1, e: 1, f: 2 });
  assert.equal(arrivals([st('One', 'z', 'b')], was, new Map([['a', 'z']]), 2).get('z'), 1);
});
test('placement finds the right stop', () => {
  const stops = stopsOf(content), DAY = 86400000; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const result = {};
  for (const mode of ['no history', 'with history']) for (const edge of [0, 20, 60, 120, 200]) {
    let off = 0, asked = 0; const runs = 12;
    for (let r = 0; r < runs; r++) {
      const cards = new Map(); if (mode === 'with history') stops.slice(0, edge).forEach(s => s.items.forEach(id => rnd() < .8 && cards.set(id, { rating: rnd() < .9 ? 3 : 1, s: 40, last: -10 * DAY })));
      const m = begin(stops, id => cards.get(id), 0);
      while (!settled(m)) { const at = nextStopToAsk(m), id = stops[at].items.find(x => !m.used.has(x)), p = .03 + .9 / (1 + Math.exp((at - edge + .5) / 1.5)); answer(m, at, id, rnd() < p ? 'right' : rnd() < .4 ? (rnd() < .25 ? 'right' : 'wrong') : 'unsure'); }
      off += Math.abs(verdict(m).at - edge); asked += m.asked.length;
    }
    result[`${mode} ${edge}`] = [off / runs, asked / runs]; assert.ok(off / runs <= 6, `${mode}, edge ${edge}: ${off / runs} stops out`); assert.ok(asked / runs <= 25);
  }
  if (process.env.SHOW) console.log(result);
});
test('a renamed item with history under both names keeps the stronger memory, and every answer', () => {
  const db = openDb(':memory:'), run = (q, ...a) => db.prepare(q).run(...a), all = q => db.prepare(q).all().map(r => ({ ...r })); for (const u of [1, 2, 3]) run("INSERT INTO users(id,name,pass,created) VALUES(?,?,'x',0)", u, 'u' + u);
  const card = (u, item, skill, s) => run('INSERT INTO cards VALUES(?,?,?,?,5,0,0,1,0,3)', u, item, skill, s), writing = (u, item, stage) => run('INSERT INTO writing VALUES(?,?,?,0,1,0)', u, item, stage), story = (u, id, best, total) => run('INSERT INTO journeys VALUES(?,?,?,?,1,0)', u, id, best, total);
  card(1, 'v:old', 'recognise', 30); card(1, 'v:new', 'recognise', 2); card(1, 'v:old', 'produce', 3); card(1, 'v:new', 'produce', 40); card(2, 'v:old', 'recognise', 7); card(3, 'v:new', 'recognise', 9);
  writing(1, 'v:old', 3); writing(1, 'v:new', 1); writing(2, 'v:old', 1); writing(2, 'v:new', 2); story(1, 'a', 3, 3); story(1, 'b', 1, 3); story(2, 'a', 1, 3); story(2, 'b', 4, 5);
  let n = 0; for (const item of ['v:old', 'v:old', 'v:new']) run("INSERT INTO reviews VALUES(?,1,?,'recognise',3,?,NULL,'')", 'r' + ++n, item, n);
  assert.equal(applyMoves(db, new Map([['v:old', 'v:new'], ['j:a', 'j:b']])), 4);
  assert.deepEqual(all('SELECT user,item,skill,s FROM cards ORDER BY user,skill'), [[1, 'produce', 40], [1, 'recognise', 30], [2, 'recognise', 7], [3, 'recognise', 9]].map(([user, skill, s]) => ({ user, item: 'v:new', skill, s })));
  assert.deepEqual(all('SELECT user,item,stage FROM writing ORDER BY user'), [[1, 3], [2, 2]].map(([user, stage]) => ({ user, item: 'v:new', stage }))); assert.deepEqual(all('SELECT user,id,best,total FROM journeys ORDER BY user'), [{ user: 1, id: 'b', best: 3, total: 3 }, { user: 2, id: 'b', best: 4, total: 5 }]);
  assert.deepEqual(all('SELECT id,item FROM reviews ORDER BY id'), ['r1', 'r2', 'r3'].map(id => ({ id, item: 'v:new' }))); db.close();
});
