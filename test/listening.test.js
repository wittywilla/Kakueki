import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import { createServer } from 'node:http'; import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { createApp } from '../server/index.js'; import { createListening } from '../server/listening.js'; import { phones, chances, check, MODEL_SOUNDS } from '../client/phones.js'; import { loadContent } from '../server/content.js';
const temps = [], temp = () => { const d = mkdtempSync(join(tmpdir(), 'kk-hear-')); temps.push(d); return d; }; after(() => { for (const d of temps) rmSync(d, { recursive: true, force: true, maxRetries: 5 }); });
const K = s => createHash('sha256').update(s).digest('hex'), quiet = t => { for (const k of ['log', 'error']) t.mock.method(console, k, () => {}); }, sounds = k => phones(k).sounds.map(s => s.p).join(' ');
async function host(t, body, status = 200) { let hits = 0; const s = createServer((q, r) => { hits++; r.writeHead(status).end(body); }); await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { s.close(); s.closeAllConnections(); }); return { url: `http://127.0.0.1:${s.address().port}/`, hits: () => hits }; }
const spec = (url, body) => ({ version: 't', files: [{ name: 'model.bin', url, bytes: body.length, sha256: K(body) }] });
// A pretend recording in which each sound is heard clearly, one after another.
const record = said => { const rows = [0, 0, ...said.split(' ').flatMap(p => [MODEL_SOUNDS[p], MODEL_SOUNDS[p], 0]), 0], raw = new Float32Array(rows.length * 47); rows.forEach((p, t) => { raw[t * 47 + p] = 12; }); return chances(raw); }, hear = (said, kana) => check(record(said), kana);

test('kana turns into the sounds people say', () => {
  for (const [k, v] of [['しょもんだい', 'sh o m o N d a i'], ['がっこう', 'g a cl k o u'], ['ハンバーグ', 'h a N b a a g u'], ['にんぎょう', 'n i N gy o u'], ['パーティー', 'p a a t i i'], ['シェフ', 'sh e f u'], ['おはよう、ございます。', 'o h a y o u g o z a i m a s u']]) assert.equal(sounds(k), v);
  for (const k of ['', 'ー', 'hello', '漢字']) assert.equal(phones(k), null, k);
});
test('every spoken line in the course can be checked', () => {
  const bad = []; for (const i of loadContent(temp()).items) if ((i.kind === 'vocab' || i.kind === 'phrase') && !/[〜~]/.test(i.kana) && !phones(i.kana)) bad.push(i.kana); assert.deepEqual(bad, []);
});
test('a clear line passes, whichever natural way it is said', () => {
  for (const [said, kana] of [['k a i t o o', 'かいとう'], ['k a i t o u', 'かいとう'], ['k i r e e', 'きれい'], ['k i r e i', 'きれい'], ['w a t a sh i w a n e k o', 'わたしはねこ'], ['e k i e i k u', 'えきへいく'], ['d e s U', 'です']]) assert.equal(hear(said, kana).grade, 'clear', said);
});
test('the sound that was off is the one it points at', () => {
  const one = (said, kana) => { const r = hear(said, kana), o = r.off[0]; return [r.grade, o && r.beats[o.at], o?.kind, o?.got]; };
  assert.deepEqual(one('k a e t o o', 'かいとう'), ['close', 'い', 'swap', 'え']); assert.deepEqual(one('s i t a u k e', 'したうけ').slice(0, 3), ['close', 'し', 'swap']); assert.deepEqual(one('h i t a u k e', 'したうけ'), ['close', 'し', 'swap', 'ひ']);
  assert.deepEqual(one('g a k o o', 'がっこう').slice(0, 3), ['close', 'っ', 'missing']); const long = hear('k a i t o', 'かいとう'); assert.equal(long.grade, 'close'); assert.equal(long.off[0].kind, 'missing');
});
test('a different line, half a line and silence are told apart', () => {
  assert.equal(hear('m o k u y o o b i', 'したうけ').grade, 'off'); assert.equal(hear('k o n o m a ch i o', 'このまちをまもろう').grade, 'part'); assert.equal(check(record('sil'), 'したうけ').grade, 'quiet'); assert.equal(hear('a', 'hello'), null);
});
test('downloads are checked, and a good one is fetched only once', async t => {
  quiet(t); const body = Buffer.from('MODEL'), good = await host(t, body), bad = await host(t, Buffer.from('MODEX')), long = await host(t, Buffer.from('MODELMODEL')), gone = await host(t, '', 404);
  for (const h of [bad, long, gone]) { const dir = temp(), l = createListening({ dirs: [dir], spec: spec(h.url, body) }); await l.download(); assert.equal(l.status().ready, false); assert.ok(l.status().error); assert.deepEqual(readdirSync(dir), []); assert.equal(l.open('model.bin'), null); }
  const dir = temp(), l = createListening({ dirs: [dir], spec: spec(good.url, body) }); await Promise.all([l.download(), l.download()]); assert.equal(good.hits(), 1); assert.equal(l.status().ready, true); assert.equal(l.open('../secret'), null); await l.download(); assert.equal(good.hits(), 1, 'nothing is fetched twice');
});
test('only the owner can fetch it, and only people signed in can use it', async t => {
  quiet(t); const body = Buffer.from('MODEL'), web = await host(t, body), dataDir = temp(), app = createApp({ dataDir, allowSignup: true, listeningSpec: spec(web.url, body) }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); t.after(() => { app.server.close(); app.server.closeAllConnections(); app.db.close(); });
  const at = `http://127.0.0.1:${app.server.address().port}`, who = async n => { const r = await fetch(at + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: n, salt: K(n).slice(0, 32), key: K(n + 1), recovery: K(n + 2) }) }); assert.equal(r.status, 200, await r.clone().text()); const cookie = r.headers.get('set-cookie').split(';')[0]; return (p, o = {}) => fetch(at + p, { ...o, headers: { cookie, 'content-type': 'application/json', ...o.headers } }); };
  const a = await who('Owner'), b = await who('Guest'), post = { method: 'POST', body: '{}' }; assert.equal((await b('/api/admin/get-listening', post)).status, 403); assert.equal((await b('/api/listening/model.bin')).status, 404); assert.equal(web.hits(), 0);
  assert.equal((await a('/api/admin/get-listening', post)).status, 200); for (let i = 0; i < 50 && !(await (await b('/api/listening')).json()).ready; i++) await new Promise(r => setTimeout(r, 20));
  const r = await b('/api/listening/model.bin'); assert.equal(await r.text(), 'MODEL'); assert.equal((await fetch(at + '/api/listening/model.bin')).status, 401); assert.ok(existsSync(join(dataDir, 'listening/model.bin')));
  assert.match((await fetch(at + '/')).headers.get('content-security-policy'), /script-src 'self' 'wasm-unsafe-eval';/);
});
test('the real download list is pinned and complete', () => { const s = JSON.parse(readFileSync(new URL('../server/listening.json', import.meta.url), 'utf8')); assert.deepEqual(s.files.map(f => f.name), ['sounds.onnx', 'runtime.wasm'], 'hearing.js expects this order'); for (const f of s.files) { assert.match(f.sha256, /^[0-9a-f]{64}$/); assert.ok(f.bytes > 1e6); assert.match(f.url, /^https:\/\/\S+(@[\d.]+|[0-9a-f]{40})\//, 'fixed to one version'); } });
