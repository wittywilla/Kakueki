// Sends the same requests to the Node server and the Rust one, and compares the answers. Then each opens a data folder the other has used.
// node --test rust/test/compare.test.js   (build first: node rust/tools/course.mjs && cargo build --example serve)
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, pbkdf2Sync, randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
process.env.KAKUEKI_DESKTOP = '1';
const { createApp } = await import('../../server/index.js'), { packVoice, voiceKey } = await import('../../server/recordings.js');

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../..'), exe = join(here, '../target', process.env.PROFILE || 'debug', 'examples', 'serve' + (process.platform === 'win32' ? '.exe' : '')), tmp = mkdtempSync(join(tmpdir(), 'kakueki-rust-'));
const kids = new Set(), apps = new Set(); test.after(() => { for (const k of kids) k.kill(); for (const a of apps) { a.server.close(); a.server.closeAllConnections(); a.db.close(); } rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });
// A tiny voice: one line for anyone, and the same line in another person's voice.
const voice = join(tmp, 'voice'), clips = join(tmp, 'clips'), lines = [[voiceKey('はい'), 'the usual voice'], [voiceKey('はい', 'B'), 'another voice'], [voiceKey('はし|ハ\'シ'), 'with its melody']];
for (const [k, t] of lines) { mkdirSync(join(clips, k[0]), { recursive: true }); writeFileSync(join(clips, k[0], k + '.mp3'), t); } mkdirSync(voice); const packed = packVoice(clips, lines.map(l => l[0]), voice);

async function rust(data) {
  const kid = spawn(exe, [root, data], { env: { ...process.env, KAKUEKI_VOICE: voice }, stdio: ['ignore', 'pipe', 'inherit'] }); kids.add(kid);
  const url = await new Promise((ok, no) => { let t = ''; kid.stdout.on('data', d => { t += d; const m = /http:\/\/[\d.:]+/.exec(t); if (m) ok(m[0]); }); kid.on('exit', c => no(new Error('The Rust server stopped: ' + c))); });
  return { url, stop: () => new Promise(r => { kids.delete(kid); kid.removeAllListeners('exit'); kid.on('exit', r); kid.kill(); }) };
}
async function node(data) {
  mkdirSync(join(data, 'recordings'), { recursive: true }); cpSync(join(voice, packed.file), join(data, 'recordings', packed.file)); const app = createApp({ dataDir: data, voiceFile: packed }); apps.add(app); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${app.server.address().port}`, stop: async () => { apps.delete(app); app.server.close(); app.server.closeAllConnections(); app.db.close(); } };
}
// Plain requests, so paths reach the server exactly as written.
const ask = (s, method, path, body, headers = {}) => new Promise((ok, no) => {
  const u = new URL(s.url), r = request({ host: u.hostname, port: u.port, method, path, headers: { ...(s.cookie && { cookie: s.cookie.replace(/^kakueki_\d+/, 'kakueki_' + u.port) }), ...(body !== undefined && { 'content-type': 'application/json' }), ...headers } }, a => {
    const parts = []; a.on('data', d => parts.push(d)); a.on('end', () => { const c = a.headers['set-cookie']?.[0]; if (c) s.cookie = c.split(';')[0]; const raw = Buffer.concat(parts); let json; try { json = JSON.parse(raw); } catch {} ok({ status: a.statusCode, headers: a.headers, raw, json }); });
  }); r.on('error', no); r.end(body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body));
});
// The same, except for clocks, random tokens and the last digits of long sums. Progress fades by the millisecond, so it gets a little more room.
const TIMES = new Set(['now', 'last', 'due', 'ts']), DATE = /^\d{4}-\d\d-\d\dT[\d:]{8}\.\d{3}Z$/;
function same(a, b, at = '') {
  if (typeof a === 'number' && typeof b === 'number') { const near = TIMES.has(at.split('.').at(-1)) || /^\.?reviews\.\d+\.0$/.test(at) ? 20000 : Math.abs(a) * (at.startsWith('.progress') ? 1e-6 : 1e-9) + 1e-9; assert.ok(Math.abs(a - b) <= near, `${at}: ${a} and ${b}`); return; }
  if (a && b && typeof a === 'object' && typeof b === 'object') { assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort(), 'fields of ' + (at || 'the answer')); for (const k of Object.keys(a)) same(a[k], b[k], at + '.' + k); return; }
  if (at === '.exported') { assert.match(b, DATE); assert.ok(Math.abs(Date.parse(b) - Date.parse(a)) < 20000); return; }
  assert.equal(b, a, at);
}
const IGNORE = new Set(['date', 'connection', 'keep-alive', 'transfer-encoding', 'content-length', 'set-cookie']), heads = h => Object.fromEntries(Object.entries(h).filter(([k]) => !IGNORE.has(k)).sort());
const plain = a => (a.headers['content-encoding'] === 'gzip' ? gunzipSync(a.raw) : a.raw), tidy = c => c?.[0].replace(/^kakueki_\d+=[0-9a-f]*/, 'kakueki=…');
const key = (pw, salt) => pbkdf2Sync(pw, Buffer.from(salt, 'hex'), 1000, 32, 'sha256').toString('hex'), hex = n => randomBytes(n).toString('hex');

test('the two servers give the same answers', async t => {
  const n = await node(join(tmp, 'n')), r = await rust(join(tmp, 'r')); let count = 0;
  const both = async (method, path, body, headers) => { const [a, b] = [await ask(n, method, path, body, headers), await ask(r, method, path, body, headers)], what = `${method} ${path} ${JSON.stringify(body ?? '').slice(0, 80)}`; count++;
    try { assert.equal(b.status, a.status); assert.deepEqual(heads(b.headers), heads(a.headers)); assert.equal(tidy(b.headers['set-cookie']), tidy(a.headers['set-cookie'])); if (a.json) same(a.json, b.json); else assert.ok(plain(a).equals(plain(b)), 'the bytes differ'); } catch (e) { throw new Error(what + ': ' + e.message); } return a; };
  const salt = hex(16), me = { name: 'Tester', salt, key: key('four quiet trains', salt), recovery: hex(32) };

  await t.test('before signing in', async () => {
    for (const p of ['/', '/app.js', '/style.css', '/favicon.svg', '/manifest.webmanifest', '/sw.js', '/learn', '/no-such.js', '/../package.json', '/%2e%2e/package.json', '/..%2fpackage.json', '/a/..%2f..%2fserver%2fdb.js', '/%00.js', '/%zz', '/strokes/hiragana.json', '/strokes/N5.json', '/strokes/N9.json', '/api/status', '/api/state', '/api/content', '/api/voices', '/api/nothing']) await both('GET', p);
    await both('HEAD', '/app.js'); await both('POST', '/app.js', {}); await both('DELETE', '/'); for (const f of readdirSync(join(root, 'client/fonts')).slice(0, 4)) await both('GET', '/fonts/' + f);
    await both('POST', '/api/signup', 'not json'); await both('POST', '/api/signup', {}, { 'content-type': 'text/plain' }); await both('POST', '/api/signup', {}); await both('POST', '/api/signup', { name: 'x'.repeat(41) }); await both('POST', '/api/signup', { name: 'A' }); await both('POST', '/api/signup', { ...me, password: 'old' }); await both('POST', '/api/signup', { ...me, key: 'short' });
  });
  await t.test('an account', async () => {
    await both('POST', '/api/signup', me); await both('GET', '/api/status'); await both('GET', '/api/state'); await both('POST', '/api/signup', { ...me, name: 'Second' }); await both('POST', '/api/salt', { name: ' tester ' }); await both('POST', '/api/logout', {}); await both('GET', '/api/state'); await both('GET', '/api/status');
    for (const p of [{ name: 'Tester', key: hex(32) }, { name: 'Nobody', key: hex(32) }, { name: 'Tester' }, { name: 'TESTER', key: me.key }]) await both('POST', '/api/login', p);
    const [a, b, c] = [await ask(r, 'POST', '/api/salt', { name: 'Nobody' }), await ask(r, 'POST', '/api/salt', { name: 'nobody' }), await ask(r, 'POST', '/api/salt', { name: 'Other' })]; assert.match(a.json.salt, /^[0-9a-f]{32}$/); assert.equal(a.json.salt, b.json.salt); assert.notEqual(a.json.salt, c.json.salt);
  });
  await t.test('the course', async () => { const a = await both('GET', '/api/content'); assert.ok(a.raw.length > 1e6); await both('GET', '/api/content', undefined, { 'if-none-match': a.headers.etag }); });
  await t.test('a lesson', async () => {
    const now = Date.now(), day = new Date().toISOString().slice(0, 10), D = 86400000, rev = (id, item, rating, ago, skill = 'recognise') => ({ id, item, skill, rating, ts: now - ago, source: 'lesson' }), zone = new Date().getTimezoneOffset(), items = JSON.parse(plain(await ask(n, 'GET', '/api/content'))).items, pick = k => items.filter(i => i.kind === k).map(i => i.id), [v, k, w, g] = ['kana', 'kanji', 'vocab', 'grammar'].map(pick);
    await both('POST', '/api/reviews', { reviews: [rev('1', v[0], 3, 40 * D), rev('2', v[0], 3, 38 * D), rev('3', v[0], 2, 30 * D), rev('4', v[0], 1, 9 * D), rev('5', v[0], 4, 2 * D), rev('6', v[0], 3, 1000), rev('7', v[0], 1, 500), rev('8', w[0], 4, 0, 'produce')], day, zone });
    await both('POST', '/api/reviews', { reviews: [rev('1', v[0], 3, 0), rev('b1', 'no:such', 3, 0), rev('b2', v[1], 5, 0), rev('b3', v[1], 3, 0, 'sing'), { ...rev('b4', v[2], 3, 0), ts: null }, { ...rev('b5', v[3], 3, 0), ts: now + 9e9 }, { ...rev('b6', k[0], 2, 0), ts: now - .5 }, { item: v[1] }], day: '2001-01-01', zone });
    await both('POST', '/api/reviews', { reviews: Array.from({ length: 30 }, (_, i) => rev('c' + i, [...w.slice(5, 20), ...k.slice(1, 10), ...g.slice(0, 6)][i], i % 4 + 1, i * 10)), day, zone }); await both('POST', '/api/reviews', { reviews: 'x' }); await both('POST', '/api/reviews', {});
    await both('POST', '/api/writing', { rows: [{ item: v[0], stage: 2, clean: 3, tries: 9, ts: now - 50 }, { item: k[0], stage: 9, clean: 0, tries: 0, ts: now }, { item: w[0], stage: 1, clean: 1, tries: 1, ts: now }, { item: v[0], stage: 1, clean: 1, tries: 1, ts: now - 5000 }], day }); await both('POST', '/api/writing', {}); await both('POST', '/api/tap', { day }); await both('POST', '/api/tap', { day: '2020-02-30' });
    await both('POST', '/api/settings', { furigana: 'always', romaji: true, goal: 15, retention: .93, theme: 5, rate: 'fast', nonsense: 1, voice: 'x'.repeat(200), kanjiKana: false }); await both('POST', '/api/settings', []); await both('GET', '/api/state');
  });
  await t.test('stories, scenes, the shop and "I already know this"', async () => {
    const day = new Date().toISOString().slice(0, 10), c = JSON.parse(plain(await ask(n, 'GET', '/api/content'))), { QUESTS } = await import('../../client/quests.js'), { MANGA } = await import('../../client/manga-data.js'), { SHOP } = await import('../../client/shop.js'), { spokenIds } = await import('../../server/course.js'), j = c.journeys[0].id;
    for (const b of [{ id: j, score: 3, total: 5 }, { id: j, score: 2, total: 3 }, { id: j, score: 1, total: 9 }, { id: j, score: 500, total: -4 }, { id: j, score: '4', total: 2.9 }, { id: j }, { id: 'none' }, {}]) await both('POST', '/api/journeys', b);
    const picks = MANGA.find(m => m.pick), reads = MANGA.find(m => !m.pick), scenes = [[QUESTS[0].id, Object.keys(QUESTS[0].endings)[0]], [QUESTS[0].id, 'toString'], [picks.id, picks.pick.options[0].end], [reads.id, 'read'], [reads.id, 'done'], [spokenIds({ spoken: c.spoken })[0], 'done'], ['none', 'done'], [undefined, undefined]];
    for (const [id, ending] of scenes) await both('POST', '/api/scenes', { id, ending, day }); await both('POST', '/api/scenes', { id: reads.id, ending: 'read', day: '2001-01-01' });
    const priced = SHOP.filter(x => x.price).sort((a, b) => a.price - b.price), gift = SHOP.find(x => x.days), free = SHOP.find(x => !x.price && !x.days); for (const x of [priced[0], priced[0], priced.at(-1), gift, free].filter(Boolean)) await both('POST', '/api/buy', { id: x.id }); await both('POST', '/api/buy', {});
    // Due dates have some luck in them, so only the count is compared.
    const ids = c.items.slice(-60).map(i => i.id); await both('POST', '/api/known', { items: [...ids, ids[0], 'no:such', 7, null], of: 800 }); await both('POST', '/api/known', { items: ids }); await both('POST', '/api/known', {});
    const now = Date.now(), cards = (await ask(r, 'GET', '/api/state')).json.cards.filter(c => ids.includes(c.item)); assert.equal(cards.length, 60); for (const c of cards) { assert.ok(c.due > now + 2.9 * 864e5 && c.due < now + 43.1 * 864e5); assert.deepEqual([c.s, c.d, c.reps, c.lapses, c.rating], [20, 5, 1, 0, 3]); } assert.ok(new Set(cards.map(c => c.due)).size > 50);
    for (const d of ['n', 'r']) { const db = new DatabaseSync(join(tmp, d, 'kakueki.db')); for (const id of ids) db.prepare('DELETE FROM cards WHERE item=?').run(id); db.close(); }
  });
  await t.test('practice tests: every question, marked both ways', async () => {
    const { loadContent } = await import('../../server/content.js'), exams = loadContent(join(tmp, 'none')).exams;
    for (const level of Object.keys(exams)) {
      await both('GET', '/api/exam?level=' + level); const qs = exams[level], ids = qs.map(q => q.id), by = f => Object.fromEntries(qs.map((q, i) => [q.id, f(q, i)]));
      for (const f of [q => q.answer, () => 0, (q, i) => (i % 3 ? q.answer : 9), (q, i) => (i % 2 ? q.answer : null)]) await both('POST', '/api/exam', { level, ids, answers: by(f), seconds: 61.7 }); await both('POST', '/api/exam', { level, ids: [...ids.slice(0, 19), 'x', 5], answers: { [ids[0]]: '1', [ids[1]]: 1.5 } }); await both('POST', '/api/exam', { level, ids: [] });
    }
    await both('GET', '/api/exam'); await both('GET', '/api/exam?level=N9'); await both('POST', '/api/exam', {}); assert.equal((await ask(r, 'POST', '/api/exam', { level: 'constructor', ids: ['a'] })).status, 404); // Node answers 500
  });
  await t.test('a new password, and the recovery code', async () => {
    const was = { n: n.cookie, r: r.cookie }, s2 = hex(16), next = key('five loud buses', s2), code2 = hex(32), code3 = hex(32);
    for (const p of ['password', 'recovery-code']) { await both('POST', '/api/' + p, {}); await both('POST', '/api/' + p, { key: hex(32), salt: s2, next, recovery: code2 }); await both('POST', '/api/' + p, { password: 'old', key: me.key, salt: s2, next }); }
    const other = await Promise.all([n, r].map(async s => { const o = { url: s.url }; assert.equal((await ask(o, 'POST', '/api/login', { name: 'Tester', key: me.key })).status, 200); return o; }));
    await both('POST', '/api/password', { key: me.key, salt: s2, next }); assert.equal((await both('GET', '/api/status')).json.user.name, 'Tester', 'this device stays signed in'); for (const o of other) assert.equal((await ask(o, 'GET', '/api/state')).status, 401, 'other devices are signed out');
    await both('POST', '/api/login', { name: 'Tester', key: me.key }); await both('POST', '/api/login', { name: 'Tester', key: next }); await both('POST', '/api/salt', { name: 'Tester' }); await both('POST', '/api/recovery-code', { key: next, recovery: code2 });
    // The old code is dead, the new one works once, and using it signs everyone out.
    const give = (name, code, recovery = code3) => ({ name, code, salt, key: me.key, recovery }); await both('POST', '/api/recover', give('Tester', me.recovery)); await both('POST', '/api/recover', give('Nobody', code2)); await both('POST', '/api/recover', {}); await both('POST', '/api/recover', give('tester', code2)); await both('POST', '/api/recover', give('Tester', code2)); await both('GET', '/api/state');
    for (const [s, k] of [[n, 'n'], [r, 'r']]) assert.equal((await ask({ url: s.url, cookie: was[k] }, 'GET', '/api/state')).status, 401); await both('POST', '/api/login', { name: 'Tester', key: me.key });
    // An owner's code runs out after a day. Written straight into both databases, as the server page would.
    const set = (until, c) => { for (const d of ['n', 'r']) { const db = new DatabaseSync(join(tmp, d, 'kakueki.db')); db.prepare('UPDATE users SET reset=?, reset_until=?').run(createHash('sha256').update('code:' + c).digest('hex'), until); db.close(); } }, owners = hex(32);
    set(Date.now() - 1000, owners); await both('POST', '/api/recover', give('Tester', owners)); set(Date.now() + 60000, owners); await both('POST', '/api/recover', give('Tester', owners)); await both('POST', '/api/recover', give('Tester', owners));
    // Guessing gets slow.
    let last; for (let i = 0; i < 9; i++) last = await both('POST', '/api/recovery-code', { key: hex(32), recovery: code2 }); assert.equal(last.status, 429);
  });
  await t.test('the export', async () => { const a = await both('GET', '/api/state'), e = await both('GET', '/api/export'); assert.equal(e.headers['content-disposition'], 'attachment; filename="kakueki-export.json"'); assert.equal(e.json.cards.length, a.json.cards.length); });
  await t.test('the voice', async () => {
    const q = (text, more = {}) => '/api/tts?' + new URLSearchParams({ text, voice: 0, ...more }); await both('GET', '/api/voices'); await both('GET', '/api/tts'); await both('GET', q('いいえ')); await both('GET', q('はい', { kana: 'no' })); await both('GET', q(' は い　', { role: 'B' })); await both('GET', q('はい', { role: 'T' })); await both('GET', q('はし', { kana: 'ハ\'シ' }));
    for (const range of ['bytes=0-', 'bytes=2-5', 'bytes=-4', 'bytes=3-999', 'bytes=999-', 'bytes=5-2', 'bytes=-', 'bytes=0-1,3-4', 'lines=1-2']) await both('GET', q('はい'), undefined, { range });
  });
  await t.test('listening', async () => { const s = (await ask(r, 'GET', '/api/listening')).json; assert.equal(s.ready, false); assert.equal(s.files.length, 2); await both('GET', '/api/listening/sounds.onnx'); await both('GET', '/api/listening/..%2fkakueki.db'); await both('GET', '/api/listening'); });
  t.diagnostic(`${count} requests answered alike`); await n.stop(); await r.stop();

  // Each opens a folder the other made. Only copies are used.
  for (const [name, first, second] of [['n', rust, node], ['r', node, rust]]) await t.test(name === 'n' ? 'Rust opens a folder from Node, and Node can still open it afterwards' : 'and the other way round', async () => {
    const dir = join(tmp, name + '-copy'); cpSync(join(tmp, name), dir, { recursive: true }); const before = name === 'n' ? n : r, cookie = before.cookie;
    const own = await first(dir), key1 = await ask(own, 'POST', '/api/login', { name: 'Tester', key: me.key }); assert.equal(key1.status, 200); const s1 = (await ask(own, 'GET', '/api/state')).json; assert.equal(s1.user.name, 'Tester'); assert.equal(s1.cards.length, 35); assert.equal(s1.settings.goal, 15); assert.equal(s1.writing[Object.keys(s1.writing)[0]].tries, 9);
    const old = { url: own.url, cookie }; assert.equal((await ask(old, 'GET', '/api/state')).status, 200, 'still signed in from before'); assert.equal((await ask(own, 'POST', '/api/reviews', { reviews: [{ id: 'later', item: s1.cards[0].item, skill: s1.cards[0].skill, rating: 3, ts: Date.now() }] })).status, 200); await own.stop();
    const back = await second(dir); assert.equal((await ask(back, 'POST', '/api/login', { name: 'Tester', key: me.key })).status, 200); const s2 = (await ask(back, 'GET', '/api/state')).json; assert.equal(s2.reviews.length, s1.reviews.length + 1); assert.deepEqual(s2.settings, s1.settings); await back.stop();
  });
  await t.test('both make the same tables', () => {
    const shape = d => { const db = new DatabaseSync(join(tmp, d, 'kakueki.db')); try { assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok'); return db.prepare('SELECT type, name, sql FROM sqlite_master ORDER BY name').all().map(x => ({ ...x })); } finally { db.close(); } }; assert.deepEqual(shape('r'), shape('n'));
  });
});
