import { dailyPlayer } from '../scripts/daily-player.js';
import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import { createServer } from 'node:http'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import { fileURLToPath } from 'node:url'; import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { createApp } from '../server/index.js'; import { createRecordings, packVoice, voiceKey } from '../server/recordings.js';
const temps = [], temp = () => { const d = mkdtempSync(join(tmpdir(), 'kk-rec-')); temps.push(d); return d; };
after(() => { for (const d of temps) rmSync(d, { recursive: true, force: true, maxRetries: 5 }); });
const K = s => createHash('sha256').update(s).digest('hex'), quiet = t => { for (const k of ['log', 'error']) t.mock.method(console, k, () => {}); };
function pack(dir, lines) { const clips = temp(), keys = []; for (const [text, who, body] of lines) { const k = voiceKey(text, who); mkdirSync(join(clips, k[0]), { recursive: true }); writeFileSync(join(clips, k[0], k + '.mp3'), body); keys.push(k); } mkdirSync(dir, { recursive: true }); return packVoice(clips, keys, dir); }
const LINES = [['猫です', 'n', 'CAT-CLIP'], ['猫です', 'B', 'CAT-BY-B'], ["箸が|ハ'シガ", 'n', 'CHOPSTICKS']];
async function host(t, body, status = 200) { let hits = 0; const s = createServer((q, r) => { hits++; r.writeHead(status).end(body); }); await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { s.close(); s.closeAllConnections(); }); return { url: `http://127.0.0.1:${s.address().port}/v`, hits: () => hits }; }

test('a voice file gives back each line, by voice and by accent', async () => {
  const dir = temp(); pack(dir, LINES); const r = createRecordings({ dirs: [dir] }), say = async (...a) => (await r.read(...a))?.toString() ?? null;
  assert.equal(await say('猫です'), 'CAT-CLIP'); assert.equal(await say('猫 です', '', 'B'), 'CAT-BY-B'); assert.equal(await say('猫です', '', 'A'), 'CAT-CLIP');
  assert.equal(await say('箸が', "ハ'シガ"), 'CHOPSTICKS'); assert.equal(await say('箸が', "ハシ'ガ"), null, 'never the wrong accent'); assert.equal(await say('犬です'), null);
});
test('a cut-off or unrelated voice file is ignored', () => {
  const dir = temp(), p = join(dir, pack(dir, LINES).file), whole = readFileSync(p);
  for (const b of [whole.subarray(0, -3), whole.subarray(0, 20), Buffer.from('hello'), Buffer.alloc(0)]) { writeFileSync(p, b); assert.equal(createRecordings({ dirs: [dir] }).ready(), false); }
});
test('the download is checked before it is used, and a newer one replaces the old', async t => {
  quiet(t); const src = temp(), made = pack(src, LINES), body = readFileSync(join(src, made.file)), good = await host(t, body), bad = await host(t, Buffer.concat([body.subarray(0, -1), Buffer.from('!')])), long = await host(t, Buffer.concat([body, body])), gone = await host(t, '', 404);
  for (const h of [bad, long, gone]) { const dir = join(temp(), 'recordings'), r = createRecordings({ dirs: [dir], file: { ...made, url: h.url } }); await r.download(); assert.equal(r.ready(), false); assert.ok(r.status().error); assert.deepEqual(readdirSync(dir), [], 'nothing is left behind'); }
  const dir = join(temp(), 'recordings'); pack(dir, [['古い', 'n', 'OLD']]); const r = createRecordings({ dirs: [dir], file: { ...made, url: good.url } }); assert.deepEqual([r.ready(), r.status().current], [true, false]);
  await Promise.all([r.download(), r.download()]); assert.equal(good.hits(), 1, 'two presses, one download'); assert.equal(r.status().current, true); assert.deepEqual(readdirSync(dir), [made.file]); assert.equal(String(await r.read('猫です')), 'CAT-CLIP');
});
test('the app plays recordings, in parts when a browser asks, and only the owner can fetch them', async t => {
  quiet(t); const src = temp(), made = pack(src, LINES), web = await host(t, readFileSync(join(src, made.file))), dataDir = temp(), app = createApp({ dataDir, allowSignup: true, voiceFile: { ...made, url: web.url } });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r)); t.after(() => { app.server.close(); app.server.closeAllConnections(); app.db.close(); });
  const at = `http://127.0.0.1:${app.server.address().port}/api/`, who = async n => { const r = await fetch(at + 'signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: n, salt: K(n).slice(0, 32), key: K(n + 1), recovery: K(n + 2) }) }), cookie = r.headers.get('set-cookie').split(';')[0]; return (p, o = {}) => fetch(at + p, { ...o, headers: { cookie, 'content-type': 'application/json', ...o.headers } }); };
  const a = await who('Owner'), b = await who('Guest'), post = { method: 'POST', body: '{}' }, line = 'tts?voice=0&text=' + encodeURIComponent('猫です');
  assert.equal((await b('admin/get-voice', post)).status, 403); assert.equal(web.hits(), 0, 'nothing is fetched until the owner asks');
  if (!app.admin) return; const before = await (await a('voices')).json(); if (!before.voices.length) assert.equal((await a(line)).status, 503);
  assert.equal((await a('admin/get-voice', post)).status, 200); for (let i = 0; i < 50 && !(await (await a('admin/voice')).json()).recorded.current; i++) await new Promise(r => setTimeout(r, 20));
  assert.equal((await (await b('voices')).json()).voices[0].id, 0); const r = await b(line); assert.equal(r.headers.get('content-type'), 'audio/mpeg'); assert.equal(await r.text(), 'CAT-CLIP');
  const p = await b(line, { headers: { range: 'bytes=0-1' } }); assert.deepEqual([p.status, p.headers.get('content-range'), await p.text()], [206, 'bytes 0-1/8', 'CA']); assert.equal((await b(line, { headers: { range: 'bytes=50-' } })).status, 416);
  assert.equal(await (await b(line + '&role=B')).text(), 'CAT-BY-B'); assert.equal((await b('tts?voice=0&text=' + encodeURIComponent('犬です'))).status, 404);
  assert.ok(existsSync(join(dataDir, 'recordings', made.file)));
});

// Built by the recorder in a process of its own: the same work takes three times as long inside the test runner.
let list; const listed = () => list ??= (async () => {
  const file = join(temp(), 'lines.tsv'); await promisify(execFile)(process.execPath, [fileURLToPath(new URL('../scripts/record-voice.js', import.meta.url)), '--list', file]);
  return new Map(readFileSync(file, 'utf8').split('\n').map(l => l.split('\t')).map(([k, who, text]) => [k, { who, text }]));
})();
test('buttons with a line of their own, and everything the games at a stop say, are on the recording list', async () => {
  const lines = await listed(), { S, lesson } = await import('./lesson-kit.js'), core = await import('../client/core.js'), { hasJapanese } = await import('../client/text.js'), at = new URL('../client/', import.meta.url), missing = []; let n = 0; assert.ok(lesson);
  for (const f of readdirSync(at).filter(f => f.endsWith('.js'))) for (const [, t] of readFileSync(new URL(f, at), 'utf8').matchAll(/(?:\bspeak|\bsayBtn|\bvoice)\('([^'$]+)'/g)) { if (!hasJapanese(t)) continue; n++; if (![undefined, 'P'].some(w => lines.has(voiceKey(t, w)))) missing.push(`${f}: ${t}`); } assert.ok(n > 5);
  assert.doesNotMatch(readFileSync(new URL('stopgames.js', at), 'utf8'), /speak\(face\(/, 'a kanji by itself has no recording, but its reading has'); for (const i of S.content.items) { const t = core.say(i); if (t && !lines.has(voiceKey(t))) missing.push(t); }
  assert.deepEqual(missing, []);
});
test('every line in the trips is on the recording list, in the right voice', async () => {
  const { QUESTS, GOODS } = await import('../client/quests.js'), { ROLE } = await import('../client/cast.js'), { plain } = await import('../client/text.js');
  const lines = await listed(), missing = new Set(), asked = new Set(), rnd = a => a[Math.random() * a.length | 0], need = (t, w) => { const id = `${w}|${t}`; if (asked.has(id)) return; asked.add(id); if (/[ぁ-ヶ一-龠]/.test(t) && !lines.has(voiceKey(plain(t), ROLE[w] || 'n'))) missing.add(`${w || 'ミケ'}: ${plain(t)}`); };
  // A meaning with anything but plain English in it would leak into the Japanese.
  assert.deepEqual([...lines.values()].map(l => l.text).filter(t => /[a-zà-ž]{2,}/.test(t.replace(/Suica/g, ''))), []);
  for (const q of QUESTS.filter(x => x.play)) for (let k = 0; k < 3000; k++) {
    const line = async o => { need(o.line[1], o.line[0]); return Math.random() < .5; }, base = { ...dailyPlayer({ line: need }), lv: rnd(['NEW', 'N5', 'N4', 'N3', 'N2', 'N1']), stopcall: async o => { if (o.how !== 'screen') need(o.line, o.who); return Math.random() < .5; }, screen: line, street: line, find: line, number: line, pick: rnd, shuffle: a => [...a].sort(() => Math.random() - .5), chance: p => Math.random() < p, vary: (n, l) => rnd(l), say: async (w, t) => need(t, w), choose: async (p, o) => { o.forEach(x => need(x.jp)); return rnd(o).v; }, blank: async (p, t, o, a) => { need(t.replace('＿＿', a)); return true; }, board: async t => { const g = rnd(t); need(`${g.track}番線 で 待[ま]ちます=待つ 。`); return g.track; }, trains: async ({ end, reach }) => { need(`急行 、 ${end} 行[い]き です 。`, 'アナウンス'); return { type: 'express', stops: reach > 2 }; }, ticket: async ({ fare, stops }) => rnd([fare, ...stops.map(x => x.fare)]),
      shop: async ({ shelf, sale }) => { const items = k ? shelf.filter(() => Math.random() < .5) : [...shelf]; if (!items.length) items.push(shelf[0]); return { items, total: items.reduce((a, x) => a + GOODS[x][2] / (x === sale ? 2 : 1), 0), sale }; }, pay: async (n, { who = '店員' } = {}) => { need(`お会計は${n}円です。`, who); need(`${n % 1000 || 5}円のお返しです。`, who); return 'ic'; } };
    await q.play(new Proxy(base, { get: (o, n) => (n in o ? o[n] : n === 'theme' ? undefined : async () => undefined) })); }
  assert.deepEqual([...missing], []);
});
test('the voice this version asks for is named after its own fingerprint and comes from our releases', () => {
  const f = JSON.parse(readFileSync(new URL('../server/voice-file.json', import.meta.url), 'utf8')); assert.match(f.sha256, /^[0-9a-f]{64}$/); assert.equal(f.file, `kakueki-voice-${f.sha256.slice(0, 8)}.bin`);
  assert.match(f.url, /^https:\/\/github\.com\/wittywilla\/Kakueki\/releases\/download\/v[\w.-]+\//); assert.ok(f.url.endsWith('/' + f.file)); assert.ok(f.bytes > 1e6 && f.clips > 1000);
});
