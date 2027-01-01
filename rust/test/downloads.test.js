// Fetches the voice, the listening model and the extras from a badly behaved site on this computer, with the Node server and the Rust one, and compares what they say.
// node --test rust/test/downloads.test.js   (build first: node rust/tools/course.mjs && cargo build --example serve)
import test, { after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { join } from 'node:path';
import { ask, exe, hex, key, pair, root, tmp } from './pair.mjs';
const { createApp } = await import('../../server/index.js'), { packVoice, voiceKey } = await import('../../server/recordings.js');
const mac = process.platform === 'darwin', wait = ms => new Promise(r => setTimeout(r, ms)), ends = []; afterEach(async () => { for (const f of ends.splice(0).reverse()) await f(); });

// ---- What there is to fetch
const pack = (dir, lines) => { const clips = join(tmp, 'clips-' + hex(4)), keys = lines.map(([text, body, who]) => { const k = voiceKey(text, who); mkdirSync(join(clips, k[0]), { recursive: true }); writeFileSync(join(clips, k[0], k + '.mp3'), body); return k; }); mkdirSync(dir, { recursive: true }); const p = packVoice(clips, keys, dir); return { ...p, body: readFileSync(join(dir, p.file)) }; };
const fresh = pack(join(tmp, 'new'), [['猫です', 'CAT'], ['猫です', 'CAT-BY-B', 'B'], ['長い', randomBytes(6e6)]]), item = (name, body) => ({ name, body, bytes: body.length, sha256: createHash('sha256').update(body).digest('hex') });
const model = [item('sounds.onnx', randomBytes(3e5)), item('runtime.wasm', randomBytes(1e5))], box = {};
if (mac) { const d = join(tmp, 'box'); mkdirSync(join(d, 'mac'), { recursive: true }); writeFileSync(join(d, 'mac/run'), '#!/bin/sh\n', { mode: 0o755 }); writeFileSync(join(d, 'mac/lib.dylib'), randomBytes(5e4)); for (const [p, kind] of [['voices', '7zip'], ['speech', 'zip']]) { const f = join(tmp, p + '.' + kind); execFileSync('/usr/bin/tar', ['--format', kind, '-cf', f, '-C', d, 'mac']); box[p] = item(p, readFileSync(f)); } }
const files = new Map([[fresh.file, fresh.body], ...model.map(f => [f.name, f.body]), ...Object.values(box).map(f => [f.name, f.body])]);

// ---- The site. how: what it does wrong. Paths look like /n/<file>, so it knows who's asking.
let how = 'good'; const hits = [], count = (who, name) => hits.filter(h => h.who === who && h.name === name).length;
const site = createServer(async (q, r) => {
  const [, who, name] = q.url.split('/'), b = files.get(name), n = b.length, range = /^bytes=(\d+)-$/.exec(q.headers.range || ''); hits.push({ who, name, range: q.headers.range, agent: q.headers['user-agent'] });
  const wrong = Buffer.from(b); wrong[n - 1] ^= 1; const go = (to, s = 302) => r.writeHead(s, { location: to }).end('moved');
  if (/^\d+$/.test(how)) return r.writeHead(+how).end('no');
  if (how === 'wrong') return r.writeHead(200, { 'content-length': n }).end(wrong); if (how === 'long') return r.writeHead(200).end(Buffer.concat([b, b])); if (how === 'short') return r.writeHead(200, { 'content-length': n - 9 }).end(b.subarray(0, n - 9)); if (how === 'open-ended short') return r.writeHead(200).end(b.subarray(0, n - 9));
  if (how === 'cut') { r.writeHead(200, { 'content-length': n }); return r.write(b.subarray(0, n >> 1), () => setTimeout(() => r.destroy(), 30)); } if (how === 'hang up') return q.socket.destroy();
  if (how === 'redirect' && !q.url.endsWith('/there')) return go(`/${who}/${name}/there`); if (how === 'redirect 307' && !q.url.endsWith('/there')) return go(`http://127.0.0.1:${site.address().port}/${who}/${name}/there`, 307);
  if (how === 'round and round') return go(q.url); if (how === 'to a file') return go('file:///etc/hosts'); if (how === 'to plain http' && !q.url.endsWith('/there')) return go(`http://localhost:${site.address().port}/${who}/${name}/there`);
  const from = range && how !== 'no ranges' ? +range[1] : 0; r.writeHead(from ? 206 : 200, { 'content-length': n - from, ...(from && { 'content-range': `bytes ${from}-${n - 1}/${n}` }) });
  if (how !== 'slow') return r.end(b.subarray(from)); for (let o = from; o < n && !r.destroyed; o += 2e5) { r.write(b.subarray(o, o + 2e5)); await wait(40); } r.end();
});
await new Promise(ok => site.listen(0, '127.0.0.1', ok)); after(() => { site.close(); site.closeAllConnections(); });
const here = `http://127.0.0.1:${site.address().port}`, system = `${process.platform}-${process.arch}`, tiny = (f, url, more) => ({ name: f.name, file: f.file, url, bytes: f.bytes, sha256: f.sha256, ...more });
const specs = (who, at = here, unpacked = 10) => ({ voice: tiny(fresh, `${at}/${who}/${fresh.file}`), listening: { version: '7', files: model.map(f => tiny(f, `${at}/${who}/${f.name}`)) }, extras: Object.fromEntries(Object.values(box).map(f => [f.name, { [system]: tiny(f, `${at}/${who}/${f.name}`, { unpacked }) }])) });

// ---- The two servers, without the voice pair.mjs gives them
const salt = hex(16), me = { name: 'Owner', salt, key: key('four quiet trains', salt), recovery: hex(32) }, room = d => { mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'server.json'), '{"signup":true}'); return d; };
async function rust(data, spec, program = exe) {
  const file = data + '.json', log = []; writeFileSync(file, JSON.stringify(spec)); const kid = spawn(program, [root, room(data)], { env: { ...process.env, KAKUEKI_DOWNLOADS: file, KAKUEKI_VOICE: join(tmp, 'none') }, stdio: ['ignore', 'pipe', 'pipe'] }); kid.stderr.on('data', d => log.push(String(d)));
  const url = await new Promise((ok, no) => { let t = ''; kid.stdout.on('data', d => { const m = /http:\/\/[\d.:]+/.exec(t += d); if (m) ok(m[0]); }); kid.on('exit', c => no(new Error(`The Rust server stopped: ${c} ${log}`))); });
  const stop = () => new Promise(r => { if (kid.exitCode !== null || kid.signalCode) return r(); kid.on('exit', r); kid.kill('SIGKILL'); }); ends.push(stop); return { url, stop, log, data };
}
async function node(data, spec) {
  const app = createApp({ dataDir: room(data), voiceFile: spec.voice, listeningSpec: spec.listening, extrasSpec: spec.extras }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); let on = true;
  const stop = async () => { if (on) { on = false; app.server.close(); app.server.closeAllConnections(); app.db.close(); } }; ends.push(stop); return { url: `http://127.0.0.1:${app.server.address().port}`, stop, data };
}
const join1 = async s => { assert.equal((await ask(s, 'POST', '/api/signup', me)).status, 200); return s; }, ls = (s, d) => (existsSync(join(s.data, d)) ? readdirSync(join(s.data, d)).sort() : []);
const status = async s => { const [v, l] = [await ask(s, 'GET', '/api/admin/voice'), await ask(s, 'GET', '/api/listening')]; assert.equal(v.status, 200, String(v.raw)); return { voice: v.json.recorded, listening: l.json, ...Object.fromEntries(v.json.extras.map(x => [x.part, x])) }; };
const settle = async (s, what) => { for (let i = 0; i < 1500; i++) { const a = (await status(s))[what]; if (!a.busy) return a; await wait(10); } throw new Error(what + ' never finished'); };
const press = (s, what) => ask(s, 'POST', '/api/admin/' + (what === 'voice' ? 'get-voice' : what === 'listening' ? 'get-listening' : 'get-extra'), box[what] ? { part: what } : {});
const fetched = async (s, what) => { assert.equal((await press(s, what)).status, 200); return settle(s, what); }, say = async (s, text, role = '') => { const a = await ask(s, 'GET', `/api/tts?text=${encodeURIComponent(text)}&role=${role}`); return a.status === 200 ? String(a.raw) : a.status; };
const quiet = t => { for (const k of ['log', 'error']) t.mock.method(console, k, () => {}); }, pairUp = async (a, more) => { const n = await join1(await node(join(tmp, a + '-n'), specs('n', ...(more || [])))), r = await join1(await rust(join(tmp, a + '-r'), specs('r', ...(more || [])))); return [n, r, pair(n, r)]; };

test('everything that can go wrong is told the same way as Node', async t => {
  quiet(t); const [n, r, both] = await pairUp('bad'); await both('GET', '/api/admin/voice'); await both('GET', '/api/listening');
  for (how of ['404', '500', '403', 'wrong', 'long', 'short', 'open-ended short', 'cut', 'hang up', 'round and round', 'to a file']) for (const what of ['voice', 'listening', ...(mac ? ['speech'] : [])]) {
    const [a, b] = [await fetched(n, what), await fetched(r, what)]; assert.ok(a.error, how); if (/long|cut/.test(how)) a.done = b.done = 0; assert.deepEqual(b, a, `${what}, ${how}`); const dir = { voice: 'recordings', listening: 'listening', speech: 'engines' }[what];
    assert.deepEqual(ls(n, dir), []); const left = ls(r, dir); if (how === 'cut') { assert.equal(left.length, 1); assert.match(left[0], /\.part$/); rmSync(join(r.data, dir, left[0])); } else assert.deepEqual(left, [], `${what}, ${how}: nothing is left behind`);
  }
  assert.ok(hits.every(h => h.agent === 'kakueki')); how = 'good'; for (const what of ['voice', 'listening']) { const [a, b] = [await fetched(n, what), await fetched(r, what)]; assert.deepEqual(b, a, 'trying again works'); assert.ok(a.ready && !a.error); } await both('GET', '/api/listening/sounds.onnx'); await both('GET', '/api/voices');
});
test('no internet', async t => { quiet(t); const [n, r] = await pairUp('off', ['http://127.0.0.1:9']); for (const what of ['voice', 'listening', ...(mac ? ['speech'] : [])]) { const [a, b] = [await fetched(n, what), await fetched(r, what)]; assert.match(a.error, /Couldn't reach/); assert.deepEqual(b, a); } });
test('only the owner may ask', async t => {
  quiet(t); const [n, r, both] = await pairUp('owner'); for (const [p, b] of [['get-extra', {}], ['get-extra', { part: '../voices' }], ['get-extra', { part: 5 }], ['get-voice', 'not json'], ['get-listening', 'not json'], ['get-extra', undefined]]) await both('POST', '/api/admin/' + p, b);
  how = 'good'; const before = hits.length; await both('POST', '/api/signup', { ...me, name: 'Guest' }); for (const p of ['get-voice', 'get-listening', 'get-extra']) assert.equal((await both('POST', '/api/admin/' + p, { part: 'voices' })).status, 403); await both('GET', '/api/admin/voice'); for (const s of [n, r]) s.cookie = ''; await both('POST', '/api/admin/get-voice', {}); assert.equal(hits.length, before, 'nothing was fetched');
});
test('a new voice takes over while the server keeps answering, and the old one goes', async t => {
  quiet(t); const old = [['猫です', 'OLD-CAT']]; const made = ['n', 'r'].map(x => pack(join(tmp, 'swap-' + x, 'recordings'), old).file); assert.ok(made.every(Boolean)); const [n, r] = await pairUp('swap'); for (const s of [n, r]) { assert.equal(await say(s, '猫です'), 'OLD-CAT'); const v = (await status(s)).voice; assert.deepEqual([v.ready, v.current], [true, false]); }
  how = 'slow'; const was = count('r', fresh.file); for (const s of [n, r]) await press(s, 'voice'); const again = await press(r, 'voice'); assert.equal(again.json.busy, true); await press(r, 'listening'); const seen = []; let slowest = 0;
  for (;;) { const at = performance.now(), a = await status(r); slowest = Math.max(slowest, performance.now() - at); if (!a.voice.busy) break; seen.push(a.voice.done); assert.equal(a.voice.error, null); const s = await say(r, '猫です'); assert.ok(['OLD-CAT', 'CAT'].includes(s), String(s)); await wait(5); }
  assert.ok(new Set(seen).size > 5 && seen.every((x, i) => !i || x >= seen[i - 1]), 'progress only goes up'); assert.ok(slowest < 500, `the slowest answer took ${slowest} ms`); assert.equal(count('r', fresh.file) - was, 1, 'two presses, one download');
  assert.deepEqual(await settle(r, 'voice'), await settle(n, 'voice')); assert.ok((await settle(r, 'listening')).ready); for (const s of [n, r]) { assert.equal(await say(s, '猫です'), 'CAT'); assert.equal(await say(s, '猫です', 'B'), 'CAT-BY-B'); assert.deepEqual(ls(s, 'recordings'), [fresh.file]); } assert.ok(readFileSync(join(r.data, 'recordings', fresh.file)).equals(fresh.body));
});
test('a clip that\'s being sent when the voice changes arrives whole', async t => {
  quiet(t); const long = randomBytes(8e6), dir = join(tmp, 'playing-r'); pack(join(dir, 'recordings'), [['長い', long], ['猫です', 'OLD-CAT']]); const r = await join1(await rust(dir, specs('r'))), path = '/api/tts?text=' + encodeURIComponent('長い');
  // Someone slow: they take the first piece, and the rest only once the old voice is gone. 8 MB is more than the sockets can hold, so the server is still sending.
  const a = await new Promise((ok, no) => request(r.url + path, { headers: { cookie: r.cookie } }, ok).on('error', no).end()), parts = []; a.on('data', d => { parts.push(d); if (parts.length === 1) a.pause(); }); while (!parts.length) await wait(5);
  how = 'good'; await press(r, 'voice'); let odd = 0, asked = 0; while (!(await status(r)).voice.current) { await Promise.all(Array.from({ length: 12 }, async () => { asked++; if (!['OLD-CAT', 'CAT'].includes(await say(r, '猫です'))) odd++; })); } await settle(r, 'voice');
  assert.deepEqual(ls(r, 'recordings'), [fresh.file]); assert.equal(a.complete, false, 'it was still on its way'); a.resume(); await new Promise((ok, no) => { a.on('end', ok); a.on('error', no); }); assert.ok(Buffer.concat(parts).equals(long)); assert.ok(asked > 0); assert.equal(odd, 0); assert.equal((await ask(r, 'GET', path)).raw.length, 6e6, 'and the next one is the new voice');
});
test('stopped in the middle, it carries on from there, and still checks every byte', async t => {
  quiet(t); pack(join(tmp, 'mid', 'recordings'), [['猫です', 'OLD-CAT']]); let r = await join1(await rust(join(tmp, 'mid'), specs('m'))); const part = join(r.data, 'recordings/voice.part'), last = () => hits.filter(h => h.who === 'm').at(-1), start = async () => { const { cookie } = r; await r.stop(); r = Object.assign(await rust(join(tmp, 'mid'), specs('m')), { cookie }); };
  how = 'slow'; await press(r, 'voice'); while ((await status(r)).voice.done < 1e6) await wait(5); await start(); const kept = statSync(part).size; assert.ok(kept >= 1e6 && kept < fresh.bytes); assert.equal(await say(r, '猫です'), 'OLD-CAT', 'the old voice still works'); assert.equal((await status(r)).voice.busy, false);
  how = 'good'; let a = await fetched(r, 'voice'); assert.equal(last().range, `bytes=${kept}-`); assert.ok(a.current && a.done === fresh.bytes); assert.ok(readFileSync(join(r.data, 'recordings', fresh.file)).equals(fresh.body)); assert.equal(await say(r, '猫です'), 'CAT');
  const half = fresh.body.subarray(0, 2e6), spoilt = Buffer.from(half); spoilt[5] ^= 1; const whole = Buffer.from(fresh.body);
  for (const [left, mode, asks] of [[half, 'no ranges', 1], [spoilt, 'good', 2], [Buffer.concat([whole, half]), 'good', 1], [whole, 'good', 0]]) { writeFileSync(part, left); how = mode; const was = hits.length; a = await fetched(r, 'voice'); assert.equal(a.error, null, mode); assert.equal(hits.length - was, asks); assert.deepEqual(ls(r, 'recordings'), [fresh.file]); assert.ok(readFileSync(join(r.data, 'recordings', fresh.file)).equals(fresh.body)); }
  writeFileSync(part, half); how = '404'; assert.match((await fetched(r, 'voice')).error, /isn't on GitHub yet/); assert.equal(statSync(part).size, half.length, 'what came before is kept for next time');
});
test('redirects are followed, but never to plain http', async t => {
  quiet(t); const [n, r] = await pairUp('hop'); for (how of ['redirect', 'redirect 307']) { const [a, b] = [await fetched(n, 'listening'), await fetched(r, 'listening')]; assert.ok(a.ready); assert.deepEqual(b, a); for (const s of [n, r]) rmSync(join(s.data, 'listening'), { recursive: true }); }
  how = 'to plain http'; assert.match((await fetched(r, 'listening')).error, /Couldn't reach the download/); assert.match(r.log.join(''), /isn't a safe address/); // Node follows these
});
test('the extras are unpacked, ready to run and not marked by macOS', { skip: !mac }, async t => {
  quiet(t); how = 'good'; const [n, r] = await pairUp('extra'); for (const p of ['voices', 'speech']) { const [a, b] = [await fetched(n, p), await fetched(r, p)]; assert.ok(a.ready && a.fresh && !a.error, a.error); assert.deepEqual(b, a); }
  for (const s of [n, r]) { assert.deepEqual(ls(s, 'engines'), ['speech', 'voices']); for (const p of ['voices', 'speech']) { const f = join(s.data, 'engines', p, 'mac/run'); assert.ok(statSync(f).mode & 0o100); assert.doesNotMatch(execFileSync('/usr/bin/xattr', ['-r', join(s.data, 'engines', p)], { encoding: 'utf8' }), /quarantine/); } }
  const was = hits.length; for (const s of [n, r]) await fetched(s, 'speech'); assert.equal(hits.length, was, 'what\'s here isn\'t fetched again');
  const junk = item('speech', randomBytes(4e4)), keep = files.get('speech'), spec = w => { const s = specs(w); s.extras.speech[system] = tiny(junk, `${here}/${w}/speech`, { unpacked: 10 }); return s; }; files.set('speech', junk.body);
  const x = await join1(await node(join(tmp, 'junk-n'), spec('n'))), y = await join1(await rust(join(tmp, 'junk-r'), spec('r'))), [a, b] = [await fetched(x, 'speech'), await fetched(y, 'speech')]; files.set('speech', keep); assert.match(a.error, /couldn't be unpacked/); assert.deepEqual(b, a); assert.deepEqual([ls(x, 'engines'), ls(y, 'engines')], [[], []]);
  const [c, d] = await pairUp('vast', [here, 1e18]), [e, f] = [await fetched(c, 'speech'), await fetched(d, 'speech')]; assert.match(e.error, /enough free space/); assert.deepEqual(f, e);
});
test('a full disk', { skip: !mac && 'needs a small disk image' }, async t => {
  quiet(t); how = 'good'; const at = join(tmp, 'small'), dmg = at + '.dmg', hd = (...a) => execFileSync('/usr/bin/hdiutil', a, { stdio: 'ignore' }); mkdirSync(at); hd('create', '-size', '4m', '-fs', 'HFS+', '-volname', 'KakuekiTest', dmg); hd('attach', dmg, '-nobrowse', '-mountpoint', at); ends.push(() => hd('detach', at, '-force'));
  for (const s of ['n', 'r']) { mkdirSync(join(tmp, 'full-' + s), { recursive: true }); mkdirSync(join(at, s)); symlinkSync(join(at, s), join(tmp, 'full-' + s, 'recordings')); }
  const [n, r] = await pairUp('full'), [a, b] = [await fetched(n, 'voice'), await fetched(r, 'voice')]; assert.equal(a.error, 'There isn\'t enough free space on the server.'); assert.equal(b.error, a.error); assert.deepEqual([ls(n, 'recordings'), ls(r, 'recordings')], [[], []], 'the room is given back');
});
