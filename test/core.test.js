import test from 'node:test';
import assert from 'node:assert/strict';
import { toKana, normKana } from '../client/kana.js';
import { parseTokens, plain, hasKanji, segments } from '../client/text.js';
import { review, recall, interval } from '../server/fsrs.js';
import { loadContent } from '../server/content.js';
import { vocabFrom, kanjiFrom } from '../scripts/import.js';
import { createApp } from '../server/index.js';
const DAY = 86400000, content = loadContent('/nonexistent');

import { createHash } from 'node:crypto';
const K = s => createHash('sha256').update(s).digest('hex'), as = (name, pw) => ({ name, salt: K('s' + pw).slice(0, 32), key: K(pw), recovery: K('r' + pw) });
test('romaji input', () => {
  for (const [a, b] of [['konnichiha', 'こんにちは'], ['gakkou', 'がっこう'], ['onna', 'おんな'], ['shinbun', 'しんぶん'], ["kin'en", 'きんえん'], ['matcha', 'まっちゃ'], ['ko-hi-', 'こーひー'], ['ryokou', 'りょこう'], ['hon', 'ほん'], ['honn', 'ほん'], ['konnyaku', 'こんにゃく'], ['zasshi', 'ざっし']]) assert.equal(toKana(a), b, a);
  assert.equal(toKana('kon', false), 'こn'); assert.equal(normKana('コーヒー'), 'こーひー');
});
test('course text format', () => {
  const t = parseTokens('熊[くま]=:big bear は 食[た]べました=食べる 。');
  assert.deepEqual(t.map(x => [x.surface, x.kana, x.gloss ?? x.lemma, x.punct]), [['熊', 'くま', 'big bear', false], ['は', 'は', 'は', false], ['食べました', 'たべました', '食べる', false], ['。', '。', '。', true]]);
});
test('memory model behaves', () => {
  assert.ok(Math.abs(recall(10, 10) - 0.9) < 1e-9); assert.ok(Math.abs(interval(10, 0.9) - 10) < 1e-9);
  let c = review(null, 3, 0); assert.equal(c.due, DAY); let prev = c.due - c.last;
  for (let i = 0; i < 5; i++) { c = review(c, 3, c.due); assert.ok(c.due - c.last > prev); prev = c.due - c.last; }
  const miss = review(c, 1, c.due); assert.ok(miss.s < c.s); assert.equal(miss.due - miss.last, 600000); assert.equal(miss.lapses, 1);
  let crammed = review(null, 3, 0); const s0 = crammed.s; for (let i = 1; i < 4; i++) crammed = review(crammed, 3, i * 1000); assert.ok(crammed.s < s0 * 1.6);
});
test('course content is consistent', () => {
  assert.equal(content.byId.size, content.items.length + content.places.length, 'ids are unique');
  const placed = content.stations.flatMap(s => s.items); assert.equal(new Set(placed).size, placed.length); assert.equal(placed.length, content.items.length);
  for (const s of content.stations) { assert.deepEqual([...s.lessons.flat()].sort(), [...s.items].sort()); assert.ok(s.lessons.every(l => l.length && l.length <= 12), s.id); }
  for (const i of content.items) {
    if (i.kind === 'vocab') { assert.match(i.kana, /^[\u3040-\u30FFー]+$/, i.word); assert.ok(i.en && i.pos); }
    if (i.kind === 'phrase') { assert.match(i.kana, /^[\u3040-\u30FFー]+$/, i.phrase); assert.ok(i.note && i.register); }
    if (i.kind === 'kanji') assert.ok(i.strokes > 0 && (i.on.length || i.kun.length), i.char);
    if (i.kind === 'grammar') for (const e of i.examples) { const m = /\{([^}]+)\}/.exec(e.jp); assert.ok(m, e.jp); assert.equal(e.wrong.length, 3, e.jp); assert.ok(!e.wrong.map(plain).includes(plain(m[1])), e.jp); for (const t of parseTokens(e.jp.replace(/[{}]/g, ''))) for (const s of t.segs) assert.ok(s.r || !hasKanji(s.t), `no reading: ${e.jp}`); }
  }
  for (const s of content.situations) assert.equal(s.options.filter(o => o[1]).length, 1, s.id);
});
test('importers', () => {
  assert.deepEqual(vocabFrom('expression,reading,meaning,tags\n会う,あう,"to meet, to see",x\n', 'N5'), [{ level: 'N5', word: '会う', kana: 'あう', en: 'to meet, to see' }]);
  assert.deepEqual(kanjiFrom({ 勝: { strokes: 12, jlpt_new: 3, meanings: ['Victory', 'Win'], readings_on: ['しょう'], readings_kun: ['か.つ', '-が.ち'] } }), [{ level: 'N3', char: '勝', strokes: 12, en: 'victory, win', on: ['ショウ'], kun: ['か', 'が'] }]);
});
test('server end to end', async t => {
  const { server, db } = createApp({ dataDir: ':memory:' }); await new Promise(r => server.listen(0, '127.0.0.1', r)); t.after(() => { server.close(); server.closeAllConnections(); db.close(); });
  const base = `http://127.0.0.1:${server.address().port}`; let cookie = '';
  const call = async (m, p, b) => { const r = await fetch(base + p, { method: m, headers: { cookie, ...(b && { 'content-type': 'application/json' }) }, body: b && JSON.stringify(b) }); const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; return { status: r.status, body: await r.json().catch(() => null) }; };
  assert.equal((await call('GET', '/api/state')).status, 401);
  assert.equal((await call('POST', '/api/signup', { name: 'test', password: 'typed-in-full' })).status, 400);
  assert.equal((await call('POST', '/api/signup', as('test', 'long-enough-1'))).status, 200);
  assert.equal((await call('POST', '/api/signup', as('other', 'long-enough-1'))).status, 403);
  const item = content.items.find(i => i.kind === 'vocab').id, ts = Date.now();
  const rev = { reviews: [{ id: 'a', item, skill: 'recognise', rating: 3, ts }, { id: 'a', item, skill: 'recognise', rating: 1, ts }, { id: 'b', item: 'nope', skill: 'recognise', rating: 3, ts }] };
  const r = await call('POST', '/api/reviews', rev); assert.equal(r.body.cards.length, 1); assert.equal(r.body.cards[0].reps, 1, 'a retried answer is not counted twice');
  const st = (await call('GET', '/api/state')).body; assert.equal(st.progress.levels.N5.vocab.learned, 1); assert.ok(st.progress.levels.N5.vocab.retained > 0.99); assert.equal(st.progress.levels.N5.vocab.total, Math.max(800, content.items.filter(i => i.kind === 'vocab' && i.level === 'N5').length), 'measured against the whole level, or our list once it is longer');
  assert.deepEqual(Object.keys(st.examInfo.N5).sort(), Object.keys(content.exams.N5.filter(q => q.paper).map(q => q.paper).reduce((a, p) => ({ ...a, [p]: 1 }), {})).sort(), 'papers are listed separately');
  assert.equal((await call('POST', '/api/journeys', { id: 'mike', score: 1, total: 2 })).status, 200); await call('POST', '/api/journeys', { id: 'mike', score: 2, total: 2 }); await call('POST', '/api/journeys', { id: 'mike', score: 0, total: 2 });
  assert.deepEqual((await call('GET', '/api/state')).body.journeys.mike, { best: 2, total: 2, times: 3 });
  const at = n => new Date(Date.now() + n * DAY).toISOString().slice(0, 10), { newStamps, ...w0 } = (await call('POST', '/api/tap', { day: at(0) })).body; assert.ok(newStamps.some(s => s.id === 'days:1'), 'the first day has a stamp, and says so once');
  assert.deepEqual((await call('POST', '/api/tap', { day: at(0) })).body, w0, 'tapping twice pays once'); assert.equal((await call('POST', '/api/tap', { day: at(-9) })).status, 400);
  for (let i = 1; i <= 6; i++) db.prepare('INSERT INTO wallet VALUES(1,?,10,0)').run('tap:' + at(-i * 20)); // long gaps between visits
  db.prepare("DELETE FROM wallet WHERE key=?").run('tap:' + at(0)); const w7 = (await call('POST', '/api/tap', { day: at(0) })).body; assert.equal(w7.taps.length, 7); assert.ok(w7.owned.includes('scarf'), 'gaps never cost a streak gift');
  assert.equal((await call('POST', '/api/buy', { id: 'story' })).status, 404); await call('POST', '/api/settings', { design: 'story' }); assert.notEqual((await call('GET', '/api/state')).body.settings.design, 'story', 'the story card can never be somebody\'s own'); assert.equal((await call('POST', '/api/buy', { id: 'kabuto' })).status, 400); assert.equal((await call('POST', '/api/buy', { id: 'scarf' })).body.settings.hat, 'scarf');
  const many = Array.from({ length: 20 }, (_, i) => ({ id: 'g' + i, item: content.items[i].id, skill: 'recognise', rating: 3, ts: Date.now() })); const g1 = (await call('POST', '/api/reviews', { reviews: many, day: at(0), zone: 0 })).body.wallet; assert.deepEqual(g1.goals, [at(0)]);
  assert.equal((await fetch(base + '/..%2fserver%2findex.js')).status, 404); assert.equal((await fetch(base + '/%2e%2e/package.json')).status, 404);
  // A gap in a list is skipped, and a name every object has isn't taken for one of ours.
  const gap = await call('POST', '/api/reviews', { reviews: [null, { id: 'after-gap', item, skill: 'produce', rating: 3, ts }, 5, null] }); assert.deepEqual([gap.status, gap.body.cards.length], [200, 1]);
  for (const level of ['constructor', '__proto__', 'toString']) { assert.equal((await call('GET', '/api/exam?level=' + level)).status, 404); assert.equal((await call('POST', '/api/exam', { level, ids: ['x'] })).status, 404); }
  const odd = [null, [null], 5, 'constructor', '__proto__', {}, [5, 'constructor', {}]], KEYS = { reviews: ['reviews', 'day', 'zone'], known: ['items', 'of'], tap: ['day'], writing: ['rows', 'day'], scenes: ['id', 'ending', 'day'], buy: ['id'], settings: ['constructor', 'theme', 'toString'], journeys: ['id', 'score', 'total'], exam: ['level', 'ids', 'answers', 'seconds'], report: ['text', 'kind', 'logs'] };
  for (const [p, keys] of Object.entries(KEYS)) for (const k of keys) for (const v of odd) { const base = { exam: { level: 'N5', ids: [content.exams.N5[0].id] }, scenes: { id: content.spoken.talks[0].id, ending: 'done' }, journeys: { id: 'mike' } }[p], x = await call('POST', '/api/' + p, { ...base, [k]: v }); assert.ok(x.status < 500, `${p} with ${k}: ${JSON.stringify(v)} answered ${x.status}`); }
  await call('POST', '/api/logout', {}); assert.equal((await call('GET', '/api/state')).status, 401);
  assert.equal((await call('POST', '/api/login', as('test', 'wrong-password'))).status, 401);
  assert.equal((await call('POST', '/api/login', as('TEST', 'long-enough-1'))).status, 200);
});
