// The owner's own lessons: one file each, kept apart from the course, checked like a stranger's.
import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { createApp } from '../server/index.js'; import { loadContent, CONTENT } from '../server/content.js';
const K = s => createHash('sha256').update(s).digest('hex'), as = (name, pw) => ({ name, salt: K('s' + pw).slice(0, 32), key: K(pw), recovery: K('r' + pw) });
const temps = [], temp = () => { const d = mkdtempSync(join(tmpdir(), 'kk-own-')); temps.push(d); return d; }; after(() => { for (const d of temps) rmSync(d, { recursive: true, force: true, maxRetries: 5 }); });
async function open(t, opt = {}) {
  const dir = opt.dir || temp(), app = createApp({ dataDir: dir, ...opt }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); t.after(() => { app.server.close(); app.server.closeAllConnections(); try { app.db.close(); } catch {} });
  const at = `http://127.0.0.1:${app.server.address().port}/api/`; let cookie = ''; const a = async (path, body) => { const r = await fetch(at + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body) }), c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; return { status: r.status, ...(await r.json().catch(() => ({}))) }; };
  const o = as('Owner', 'password-1'); if ((await a('signup', o)).status !== 200) await a('login', o); await a('admin/unlock', { key: K('password-1') }); return { app, a, dir };
}
const LESSON = `// A comment
== lesson
id | abc123
level | N5
stop | Grandma's kitchen | おばあちゃんの台所 | obaachan no daidokoro
after | First words
== words
猫|ねこ|n|cat
炊飯器|すいはんき|n|rice cooker
しゃもじ|しゃもじ|n|rice paddle
== examples
@ 炊飯器|すいはんき
- {炊飯器[すいはんき]} は どこ です か 。|Where's the rice cooker?
! Every kitchen has one.
@ 猫|ねこ
- 台所[だいどころ] に {猫[ねこ]} が います 。|There's a cat in the kitchen.
== grammar
@ 〜てみて|have a go at…
An explanation.
- 食[た]べて {みて} 。|Have a taste.|みる,みた,いて
== talk
@ own-abc123 | N5/Grandma's kitchen | 台所[だいどころ]で | In the kitchen | offer to help | home-room
お母さん> 手伝[てつだ]って 。|Give me a hand.
ミケ> はい 。|Sure.
? What does she want? | Help | A cat | A nap
== story
@ own-abc123 | story | ごはん | ごはん | Rice | 1 | A kitchen |
:start
> ご飯[はん] です 。|It's rice.
? Hungry?
* はい 。|Yes.|end|good|
* いいえ 。|No.|end|okay|
:end
> おわり 。|The end.
`, FILE = 'own-abc123.txt';
const hashOf = async a => (await a('admin/lesson?file=' + FILE)).hash, put = async (a, text, more) => a('admin/lesson', { file: FILE, text, hash: await hashOf(a), ...more });

test('a lesson of your own gets its own stop, and nothing built in moves', async t => {
  const { a, app } = await open(t), was = JSON.parse(app.content.json), tried = await a('admin/lesson-check', { file: FILE, text: LESSON });
  assert.deepEqual(tried.errors, []); assert.equal(tried.stop.name, 'Grandma\'s kitchen'); assert.equal(tried.talks.length, 1); assert.equal(tried.journeys.length, 1); assert.ok(tried.voice.missing > 0); assert.equal(app.content.etag, (await import('../server/content.js')).pack(was, {}).etag, 'trying saves nothing');
  assert.equal((await put(a, LESSON)).status, 200); const now = app.content, st = now.stations.find(s => s.own);
  assert.equal(st.id, 'N5-abc123'); const line = now.stations.filter(s => s.line === 'N5'); assert.equal(line[line.indexOf(st) - 1].name, 'First words');
  assert.deepEqual(now.stations.filter(s => !s.own), was.stations, 'the other stops are just as they were'); assert.deepEqual(now.course, was.course);
  assert.ok(st.items.includes('v:猫:ねこ')); assert.equal(now.items.filter(i => i.id === 'v:猫:ねこ').length, 1, 'a word the course has is shared'); assert.ok(!now.byId.get('v:猫:ねこ').own); assert.equal(now.byId.get('v:猫:ねこ').examples.at(-1).en, 'There\'s a cat in the kitchen.'); assert.equal(now.byId.get('v:炊飯器:すいはんき').note, 'Every kitchen has one.');
  assert.deepEqual((await a('admin')).own.map(o => [o.id, o.level, o.name, o.error]), [['abc123', 'N5', 'Grandma\'s kitchen', undefined]]);
  const d = (await a('state')).progress.levels.N5.vocab.bundled; assert.equal(d, was.items.filter(i => i.level === 'N5' && i.kind === 'vocab').length, 'it isn\'t counted as part of N5');
  assert.equal((await a('admin/lesson', { file: FILE, text: LESSON, hash: 'old' })).status, 409);
});
test('renaming, removing and undoing never lose anyone\'s progress', async t => {
  const { a, app } = await open(t), know = async id => a('reviews', { reviews: [{ id: 'r' + Math.random().toString(36).slice(2) + 'xxxxxxx', ts: Date.now(), item: id, skill: 'recognise', rating: 3, source: 'lesson' }], day: new Date().toISOString().slice(0, 10), zone: 0 }), cards = async () => (await a('state')).cards.map(c => c.item);
  await put(a, LESSON); await know('v:しゃもじ:しゃもじ'); assert.ok((await cards()).includes('v:しゃもじ:しゃもじ'));
  const text = LESSON.replace('しゃもじ|しゃもじ|', '杓文字|しゃもじ|'), ask = await put(a, text); assert.equal(ask.status, 422); assert.deepEqual(ask.lost, [{ id: 'v:しゃもじ:しゃもじ', guess: 'v:杓文字:しゃもじ' }]);
  assert.equal((await put(a, text, { keep: true })).status, 200); assert.deepEqual(await cards(), ['v:杓文字:しゃもじ']);
  assert.equal((await a('admin/lesson', { file: FILE, do: 'undo' })).status, 200); assert.deepEqual(await cards(), ['v:しゃもじ:しゃもじ'], 'undo takes the progress back too');
  // Somewhere no guess would find, said outright.
  const other = LESSON.replace('しゃもじ|しゃもじ|', 'へら|へら|'); assert.equal((await put(a, other, { keep: true, moves: { 'v:しゃもじ:しゃもじ': 'v:へら:へら' } })).status, 200); assert.deepEqual(await cards(), ['v:へら:へら']);
  assert.equal((await put(a, LESSON, { keep: true, moves: { 'v:へら:へら': 'v:しゃもじ:しゃもじ' } })).status, 200); assert.deepEqual(await cards(), ['v:しゃもじ:しゃもじ'], 'and back again, with no circle');
  assert.equal((await put(a, '', { keep: true })).status, 200); assert.ok(!app.content.stations.some(s => s.own)); assert.deepEqual(await cards(), ['v:しゃもじ:しゃもじ'], 'kept, in case it comes back'); assert.equal((await a('admin/lesson', { file: FILE, do: 'undo' })).status, 200); assert.ok(app.content.stations.some(s => s.own)); assert.ok(app.content.byId.has('v:しゃもじ:しゃもじ'));
});
test('built-in lessons: a word added here and renamed later keeps its progress, and can be undone', async t => {
  const { a, app } = await open(t), file = 'vocab-n5.txt', get = () => a('admin/lesson?file=' + file), save = async (text, more) => a('admin/lesson', { file, text, hash: (await get()).hash, ...more }), cards = async () => (await a('state')).cards.map(c => c.item);
  const t0 = (await get()).text; assert.equal((await save(t0 + 'けん玉|けんだま|n|cup-and-ball toy\n')).status, 200); await a('reviews', { reviews: [{ id: 'abcdefgh1234', ts: Date.now(), item: 'v:けん玉:けんだま', skill: 'recognise', rating: 3, source: 'lesson' }], day: new Date().toISOString().slice(0, 10), zone: 0 });
  const two = t0 + '剣玉|けんだま|n|cup-and-ball toy\n', r = await save(two); assert.equal(r.status, 422); assert.equal(r.lost[0].guess, 'v:剣玉:けんだま'); assert.equal((await save(two, { keep: true })).status, 200); assert.deepEqual(await cards(), ['v:剣玉:けんだま']);
  assert.equal((await a('admin/lesson', { file, do: 'undo' })).status, 200); assert.deepEqual(await cards(), ['v:けん玉:けんだま']); assert.ok(app.content.byId.has('v:けん玉:けんだま'));
  // Taken out and put back, which used to be refused because of the line in moves.txt.
  const row = '私|わたし|pn|I, me\n'; assert.equal((await save(t0.replace(row, ''), { keep: true })).status, 200); const back = await save(t0); assert.equal(back.status, 200, JSON.stringify(back)); assert.equal(app.content.byId.get('v:私:わたし').en, 'I, me');
});
test('hostile and broken lessons are turned away with a reason', async t => {
  const { a, app } = await open(t), was = app.content.etag, bad = [
    ['<script>alert(1)</script>', /isn't a Kakueki lesson|web page code/], [LESSON.replace('rice cooker', '<img src=x onerror=alert(1)>'), /web page code/], [LESSON.replace('rice cooker', 'rice \u202ecooker'), /hidden/], [LESSON.replace('rice cooker', 'x\u0000y'), /hidden/], [LESSON.replace('home-room', 'constructor'), /no picture/], [LESSON.replace('home-room', '__proto__'), /no picture/],
    [LESSON.replace('お母さん>', 'constructor>'), /talk-people/], [LESSON.replace(':start', ':__proto__'), /can't be used/], [LESSON.replace('|end|good|', '|nowhere|good|'), /nowhere/], [LESSON.replace('abc123', '../../x'), /id/], [LESSON.replaceAll('own-abc123', 'n5-hello'), /should be called/], [LESSON.replace('|story|', '|story|').replace('own-abc123 | story', 'mike | story'), /should be called/],
    [LESSON.replace('すいはんき|n|', 'suihanki|n|'), /kana/], [LESSON.replace('炊飯器[すいはんき]', '炊飯器'), /reading/], [LESSON + 'x'.repeat(3000), /too long/], [LESSON + '// pad\n'.repeat(40000), /bigger/], [LESSON.replace('== grammar', '== moves'), /no part/], [LESSON.replace('level | N5', 'level | N9'), /level/], [LESSON.replace(/== words[\s\S]*?== grammar/, '== grammar').replace(/== grammar[\s\S]*?== talk/, '== talk'), /at least one/], ['', /./], ['== lesson\n'.repeat(3), /twice/],
  ];
  for (const [text, why] of bad) { if (!text) continue; const r = await a('admin/lesson-check', { file: FILE, text }); assert.ok(r.errors?.length, text.slice(0, 60)); assert.match(r.errors.join(' '), why); assert.doesNotMatch(r.errors.join(' '), /Cannot read|undefined/); assert.equal((await put(a, text)).status, 422); }
  assert.equal(app.content.etag, was); assert.equal((await a('admin/lesson?file=own-ABC.txt')).status, 404); assert.equal((await a('admin/lesson?file=own-../../ab.txt')).status, 404); assert.ok(!existsSync(join('lessons-own', FILE)));
});
test('an update that uses the same name for a stop leaves the owner\'s lesson where it was, with a number', async t => {
  const dir = temp(), content = temp(); cpSync(CONTENT, content, { recursive: true }); { const { a } = await open(t, { dir, contentDir: content }); await put(a, LESSON); }
  const f = join(content, 'vocab-n5.txt'); writeFileSync(f, readFileSync(f, 'utf8') + '# Grandma\'s kitchen|だいどころ|daidokoro\n茶碗蒸し|ちゃわんむし|n|savoury egg custard\n');
  const { app } = await open(t, { dir, contentDir: content }); assert.ok(app.content.byId.has('v:茶碗蒸し:ちゃわんむし')); const st = app.content.stations.find(s => s.own); assert.equal(st.name, 'Grandma\'s kitchen (2)'); assert.equal(st.id, 'N5-abc123'); assert.equal(app.content.spoken.talks.find(x => x.id === 'own-abc123').stop, 'N5/Grandma\'s kitchen (2)'); assert.match(app.content.held[0].why, /already a stop/); assert.ok(existsSync(join(dir, 'lessons-own', FILE)));
});
test('search finds sentences as they\'re read, not as they\'re written', async t => {
  const { a } = await open(t); const r = await a('admin/lesson-find?q=' + encodeURIComponent('私は学生')); assert.ok(r.hits.some(h => h.file === 'grammar.txt'), JSON.stringify(r).slice(0, 300)); assert.equal((await a('admin/lesson-find?q=')).hits.length, 0); const m = await a('admin/lesson-find?q=e'); assert.ok(m.more); assert.equal(m.hits.length, 60);
});
test('words that differ by country are kept exactly as written, all the way to learners', async t => {
  const { markOf } = await import('../client/maker-doc.js'), { a, app } = await open(t), us = markOf({ us: 'an apartment', uk: 'a flat' }), all = markOf({ us: 'trash day', uk: 'bin day', ca: 'garbage day', au: ' ' });
  assert.equal(us, '[[us: an apartment; uk: a flat]]'); assert.equal(all, '[[us: trash day; uk: bin day; ca: garbage day]]');
  const text = LESSON.replace('rice cooker\n', us + '\n').replace('There\'s a cat in the kitchen.', `It's ${all}.`); assert.notEqual(text, LESSON); const r = await put(a, text); assert.equal(r.status, 200, r.error);
  assert.equal(app.content.byId.get('v:炊飯器:すいはんき').en, us); assert.equal(app.content.byId.get('v:猫:ねこ').examples.at(-1).en, `It's ${all}.`); assert.equal((await a('admin/lesson?file=' + FILE)).text, text);
});
