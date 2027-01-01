// Voice programs: the Rust server against Node's, both talking to the same stand-ins for VOICEVOX and whisper.cpp. The real ones are never touched.
// node --test rust/test/engines.test.js   (build first: node rust/tools/course.mjs && cargo build --example home)
import test, { after, suite } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ask, exe, hex, key, pair, root, tmp } from './pair.mjs';
import { createApp } from '../../server/index.js'; import { packVoice, voiceKey } from '../../server/recordings.js'; import { spelled } from '../../server/beat.js'; import { findAll } from '../../server/engines.js'; import { CAST } from '../../client/cast.js';

const home = join(dirname(exe), 'home' + (process.platform === 'win32' ? '.exe' : '')), kids = new Set(); after(() => { for (const k of kids) k.kill('SIGKILL'); });
const wait = ms => new Promise(r => setTimeout(r, ms)), until = async (fn, ms = 25000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(40)) if (await fn()) return true; return false; };
// A little engine. Its plan reads は and へ as particles unless they're in katakana, as the real one does too often.
const beats = t => [...t.replace(/[ぁ-ゖ]/g, c => (c === 'は' ? 'わ' : c === 'へ' ? 'え' : c)).replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96))].filter(c => /[ァ-ヴー]/.test(c)).map(c => (c === 'ヘ' && t.startsWith('ヘ') ? 'エ' : c));
const moras = l => l.map(text => ({ text, consonant: /[アイウエオンー]/.test(text) ? null : 'k', consonant_length: /[アイウエオンー]/.test(text) ? null : 0.0613, vowel: 'a', vowel_length: 0.1234, pitch: 5.5 }));
const wav = (n, seed) => { const b = Buffer.alloc(44 + n * 2); b.write('RIFF'); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(24000, 24); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(((i * 7919 + seed * 31) % 65536) - 32768, 44 + i * 2); return b; };
const PEOPLE = [{ name: '四国めたん', speaker_uuid: 'a', styles: [{ name: 'あまあま', id: 0 }, { name: 'ノーマル', id: 2 }] }, { name: 'もち子さん', speaker_uuid: '9f3ee141-26ad-437e-97bd-d22298d02ad2', styles: [{ name: 'ノーマル', id: 20 }] }, { name: '里石ユカ', speaker_uuid: 'b', styles: [{ name: 'ノーマル', id: 126 }] }, { name: '玄野武宏', speaker_uuid: 'c', styles: [{ name: '喜び', id: 39 }] }, ...Object.values(CAST).map(([id, name]) => ({ name, speaker_uuid: 'x' + id, styles: [{ name: 'ノーマル', id }] }))];
async function engine() {
  const e = { seen: [], people: PEOPLE, mode: '' }, s = createServer(async (q, r) => {
    const parts = []; for await (const c of q) parts.push(c); const body = Buffer.concat(parts), u = new URL(q.url, 'http://x'), t = u.searchParams.get('text') || '', json = v => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(v)); };
    e.seen.push([q.method, q.url, u.pathname === '/inference' ? body.toString('latin1').replaceAll(/^--+(.+)\r\n/.exec(body.toString('latin1'))?.[1] || '\0', 'EDGE').replace(/-+EDGE/g, '-EDGE') : body.length ? JSON.parse(body) : null, q.headers['content-type']?.split(';')[0] ?? null]);
    if (e.mode === 'drop') return q.socket.destroy(); if (e.mode === 'fail') return r.writeHead(500).end('no'); if (e.mode === 'junk') return r.end('<html>'); if (e.mode === 'odd') return json({ detail: [] }); if (e.mode === 'slow') await wait(300); if (e.mode === 'hang') return; if (e.mode === 'drip') { r.write('['); const i = setInterval(() => r.write(' '), 200); return r.once('close', () => clearInterval(i)); }
    if (u.pathname === '/speakers') return json(e.people); if (u.pathname === '/audio_query') return json({ accent_phrases: t ? [{ moras: moras(beats(t)), accent: 1 }] : [], speedScale: 1, prePhonemeLength: 0.1, outputSamplingRate: 24000 });
    if (u.pathname === '/accent_phrases') return json([{ moras: moras([...t.replace(/['/、]/g, '')]), accent: 1 }]); if (u.pathname === '/mora_data') return json(JSON.parse(body).map(p => ({ ...p, moras: p.moras.map(m => ({ ...m, pitch: 5.9 })) })));
    if (u.pathname === '/synthesis') return r.end(wav(24000, JSON.stringify(JSON.parse(body)).length)); if (u.pathname === '/inference') return json({ text: ' 　こんにちは\n' }); r.writeHead(404).end();
  }); s.keepAliveTimeout = 0; await new Promise(r => s.listen(0, '127.0.0.1', r)); after(() => { s.close(); s.closeAllConnections(); }); e.url = `http://127.0.0.1:${s.address().port}`; return e;
}
const clips = join(tmp, 'd-clips'), voice = join(tmp, 'd-voice'), lines = [[voiceKey('はい'), 'the usual voice'], [voiceKey('はい', 'B'), 'another voice']]; for (const [k, t] of lines) { mkdirSync(join(clips, k[0]), { recursive: true }); writeFileSync(join(clips, k[0], k + '.mp3'), t); } mkdirSync(voice); const packed = packVoice(clips, lines.map(l => l[0]), voice);
// Node drops idle connections after five seconds. On a busy computer that can hit one as it's used again, so here they stay open.
async function two(name, { tts = '', stt = '', own = true } = {}) {
  const nd = join(tmp, name + '-n'), rd = join(tmp, name + '-r'); mkdirSync(join(nd, 'recordings'), { recursive: true }); if (own) cpSync(join(voice, packed.file), join(nd, 'recordings', packed.file));
  const app = createApp({ dataDir: nd, voiceFile: packed, ttsUrl: tts, sttUrl: stt }); app.server.keepAliveTimeout = 0; await new Promise(r => app.server.listen(0, '127.0.0.1', r)); after(() => { app.server.close(); app.server.closeAllConnections(); app.db.close(); });
  const kid = spawn(home, ['serve', root, rd], { env: { ...process.env, TTS_URL: tts, STT_URL: stt, KAKUEKI_VOICE: own ? voice : join(tmp, 'none') }, stdio: ['ignore', 'pipe', 'ignore'] }); kids.add(kid); const url = await new Promise((ok, no) => { kid.stdout.once('data', d => ok(String(d).trim())); kid.once('exit', no); });
  const n = { url: `http://127.0.0.1:${app.server.address().port}` }, r = { url }, both = pair(n, r), salt = hex(16); for (const p of ['/api/voices', '/api/tts?text=x']) await both('GET', p); await both('POST', '/api/listen', 'x', { 'content-type': 'audio/wav' });
  await both('POST', '/api/signup', { name: 'Tester', salt, key: key('four quiet trains', salt), recovery: hex(32) }); return { n, r, both, nd, rd };
}
const q = (text, more = {}) => '/api/tts?' + new URLSearchParams({ text, voice: 2, ...more });

// A stand-in program that says when it starts. It also starts a helper of its own, as the real engine may.
const bin = join(tmp, 'stand-in'); symlinkSync(process.execPath, join(tmp, 'node-here')); writeFileSync(bin, `#!${join(tmp, 'node-here').includes(' ') ? '/usr/bin/env node' : join(tmp, 'node-here')}
const port = +process.argv[2], stubborn = process.env.STUBBORN; if (process.env.GIVE_UP) process.exit(3); if (stubborn) process.on('SIGTERM', () => {});
const kid = require('node:child_process').spawn('sleep', ['300'], { stdio: 'ignore' });
require('node:http').createServer((q, r) => r.end(JSON.stringify([process.pid, kid.pid]))).listen(port, '127.0.0.1');`, { mode: 0o755 });
let port = 30000 + process.pid % 20000; const alive = p => { try { process.kill(p, 0); return true; } catch { return false; } }, pids = async p => { try { return await (await fetch(`http://127.0.0.1:${p}/version`)).json(); } catch { return null; } };
async function started(env = {}, cmd = bin, p = port++) { const k = spawn(home, ['start', cmd, String(p)], { env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'inherit'] }); kids.add(k); k.out = ''; k.stdout.on('data', d => { k.out += d; }); k.gone = new Promise(r => k.once('exit', r)); k.port = p; return k; }
const posix = { skip: process.platform === 'win32' && 'needs a script as a stand-in' };

// Each has stand-ins and folders of its own, so they can run side by side.
suite('voice programs', { concurrency: 4 }, () => {
  test('each line is asked for, corrected, cut and kept exactly as Node does', async t => {
    const e = await engine(), { n, r, both, nd, rd } = await two('say', { tts: e.url + '/', stt: e.url });
    const same = async (method, path, body, headers) => { e.seen.length = 0; await ask(n, method, path, body, headers); const a = e.seen.splice(0); await ask(r, method, path, body, headers); const b = e.seen.splice(0); assert.deepEqual(b, a, path); return a; };
    const list = (await both('GET', '/api/voices')).json; assert.equal(list.listen, true); assert.equal(list.voices[0].recorded, true); assert.ok(!list.voices.some(v => v.name === 'もち子さん')); assert.ok(list.voices.some(v => v.credit === 'VOICEVOX:里石ユカ（つぼみ）')); assert.ok(list.voices.some(v => v.id === 39));
    const say = ['か', '木', 'ハ', 'ヘ', 'キャ', 'ん', 'ー', 'は', 'へ', 'はち', 'はは', 'へいき', 'へや', 'ふこうへいだ', 'はなは', 'こんにちは。はい、へえ', '私は学生です', '箸が "二本" \\ です\n😀', 'a', '!?'];
    for (const text of say) { assert.ok((await same('GET', q(text))).length > 0, text); await both('GET', q(text)); } // the second time comes from each one's own cache
    for (const more of [{ kana: "ハ'シ" }, { speed: '0.9' }, { speed: '9' }, { speed: '.1' }, { speed: '1.234' }, { speed: '0' }, { speed: 'fast' }, { speed: '0x1' }, { speed: ' 1.5 ' }, { speed: 'inf' }, { speed: '-1' }, { voice: 99 }, { voice: 'x' }, { voice: 126 }, { voice: '1.1e1' }, { voice: 0 }, { voice: 0, role: 'G' }, { voice: 0, role: 'toString', speed: 1.3 }, ...Object.keys(CAST).map(role => ({ voice: 0, role, kana: "ハ'シ" }))]) { await same('GET', q('橋の上', more)); await both('GET', q('橋の上', more)); }
    for (const more of [{ voice: 0 }, { voice: '' }, { voice: 0, role: 'B' }, { voice: 2 }]) await both('GET', q('はい', more)); await both('GET', '/api/tts?text=' + encodeURIComponent('はい'));
    for (const p of ['/api/tts', q(''), q('あ'.repeat(401)), q('あ', { kana: 'abc' }), q('あ', { kana: 'ア'.repeat(61) })]) assert.equal((await both('GET', p)).status, 400);
    for (const range of ['bytes=0-1', 'bytes=44-', 'bytes=-10', 'bytes=999999999-', 'bytes=5-2']) await both('GET', q('か'), undefined, { range });
    const kept = d => readdirSync(join(d, 'voice')).sort(); assert.deepEqual(kept(rd), kept(nd), 'the same names, so either server can use the other\'s'); for (const f of kept(nd)) assert.ok(readFileSync(join(nd, 'voice', f)).equals(readFileSync(join(rd, 'voice', f))), f);
    const wavs = { 'content-type': 'audio/wav' }; assert.equal((await both('POST', '/api/listen', 'RIFF-sound', wavs)).json.heard, 'こんにちは'); assert.match((await same('POST', '/api/listen', 'RIFF-sound', wavs))[0][2], /RIFF-sound/);
    await both('POST', '/api/listen', 'x', { 'content-type': 'text/plain' }); assert.equal((await both('POST', '/api/listen', 'x'.repeat(3e6 + 1), wavs)).json.error, 'That recording is too long.'); await both('POST', '/api/listen', 'x'.repeat(3e6), wavs);
    // Two people asking for the same new line at once make one request to the engine.
    e.mode = 'slow'; e.seen.length = 0; const at = await Promise.all([1, 2, 3, 4].map(() => ask(r, 'GET', q('同じ文です')))); assert.ok(at.every(a => a.status === 200 && a.raw.equals(at[0].raw))); assert.equal(e.seen.filter(s => s[1].startsWith('/synthesis')).length, 1);
    e.mode = ''; t.diagnostic(`${both.count} requests answered alike`);
  });
  test('a program that fails, says nonsense, stops or was never there', async () => {
    const e = await engine(), { both } = await two('bad', { tts: e.url, stt: e.url }), wavs = { 'content-type': 'audio/wav' }; await both('GET', '/api/voices');
    for (const mode of ['drop', 'fail', 'junk', 'odd']) { e.mode = mode; for (const text of ['新しい文', 'か']) assert.equal((await both('GET', q(text))).status, 502, mode); await both('GET', q('はい', { voice: 0 })); if (mode !== 'odd') assert.equal((await both('POST', '/api/listen', 'x', wavs)).status, 502); }
    e.mode = ''; assert.equal((await both('GET', q('新しい文'))).status, 200, 'a failure is not remembered');
    // Ones that never answer, or never finish answering, are given five seconds.
    await Promise.all(['drop', 'junk', 'odd', 'hang', 'drip'].map(async mode => {
      const b = await engine(); b.mode = mode; const s = await two('start-' + mode, { tts: b.url }), t = Date.now(); assert.equal((await ask(s.r, 'GET', q('はい', { voice: 0 }))).status, 200); assert.ok(Date.now() - t < 4500, 'the recorded voice doesn\'t wait'); const [x, y] = await Promise.all([ask(s.n, 'GET', '/api/voices'), ask(s.r, 'GET', '/api/voices')]); assert.deepEqual(y.json, x.json); assert.equal(y.json.voices.length, 1); if (['hang', 'drip'].includes(mode)) return assert.ok(Date.now() - t < 15000);
      assert.equal((await s.both('GET', q('はい'))).status, 200); await s.both('POST', '/api/listen', 'x', wavs); assert.equal((await s.both('GET', q('新しい文'))).status, 404);
    }));
    const bare = await two('bare', { own: false }); assert.equal((await bare.both('GET', q('はい'))).status, 503); assert.equal((await bare.both('GET', '/api/voices')).json.voices.length, 0);
  });
  test('は and へ are spelled the same in thousands of made-up lines', () => {
    let s = 7; const next = n => (s = (s * 1103515245 + 12345) % 2147483648) % n, bits = ['は', 'は', 'へ', 'へ', 'い', 'ん', 'ゔ', 'ハ', 'ヶ', 'ー', '猫', '々', '龠', '。', ' ', 'a', '😀', 'こうへい', 'はなは', 'っ', '゛'], all = ['はなは', 'は', 'へ', ...Array.from({ length: 8000 }, () => Array.from({ length: 1 + next(9) }, () => bits[next(bits.length)]).join(''))];
    const got = execFileSync(home, ['lines'], { input: all.join('\n') + '\n', maxBuffer: 1e8 }).toString().split('\n'); all.forEach((l, i) => assert.equal(got[i], spelled(l), l));
  });
  test('programs are found in the same places', posix, () => {
    const put = (...p) => { const f = join(tmp, 'find', ...p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, '', { mode: 0o755 }); return f; }, find = (dirs, path = '') => JSON.parse(execFileSync(home, ['find', ...dirs], { env: { PATH: path } }));
    const same = (...names) => { const dirs = names.map(n => join(tmp, 'find', n)), a = JSON.parse(JSON.stringify(findAll(dirs, ''))), b = find(dirs); assert.deepEqual(b, { tts: null, stt: null, ...a }, names.join()); return b; }, here = { darwin: 'mac' }[process.platform] || `${process.platform}-${process.arch}`;
    mkdirSync(join(tmp, 'find/empty'), { recursive: true }); same('empty', 'missing'); put('a/voicevox/run'); put('a/whisper/m.bin'); put('a/whisper/whisper-server'); put('b/linux-cpu-x64/run'); put('b/whisper/z.bin'); put('b/whisper/a.bin'); put('b/whisper', here, 'whisper-server'); put('b/whisper/other/whisper-server'); put('c/voices/two/run'); put('c/voices/one/run'); put('c/speech/whisper/m.bin'); put('c/speech/whisper', here, 'whisper-server'); chmodSync(put('d/x/run'), 0o644); put('e/whisper/m.bin');
    for (const s of [['a'], ['b'], ['c'], ['d'], ['e'], ['e', 'a'], ['missing', 'c', 'a']]) same(...s); assert.ok(same('d').tts === null, 'a file that can\'t run is passed over');
    assert.equal(find([join(tmp, 'find/e')], dirname(put('bin/whisper-server'))).stt.cmd, join(tmp, 'find/bin/whisper-server'));
  });
  test('a program that macOS is holding back is named and left alone', { skip: process.platform !== 'darwin' && 'only Macs do this' }, () => {
    const d = join(tmp, 'held'), f = join(d, 'voicevox/run'); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, '', { mode: 0o755 }); const look = () => { const b = JSON.parse(execFileSync(home, ['find', d], { env: { PATH: '' } })); assert.deepEqual(b.held, findAll([d], '').held); return b; }, mark = v => execFileSync('/usr/bin/xattr', ['-w', 'com.apple.quarantine', v, f]);
    assert.ok(look().tts); for (const v of ['0083;00000000;Safari;', '0081;;;', '', 'zz']) { mark(v); const b = look(); assert.equal(b.tts, null); assert.deepEqual(b.held, ['Natural voice (VOICEVOX)']); } assert.match(execFileSync('/usr/bin/xattr', ['-p', 'com.apple.quarantine', f]).toString(), /zz/, 'the mark is still there'); for (const v of ['00c3;00000000;Safari;', '01c1;;;']) { mark(v); assert.ok(look().tts); }
  });
  test('a program stops when the server', { ...posix, concurrency: 4 }, async t => { await Promise.all( [['quits', k => k.stdin.end('x')], ['is stopped with Ctrl+C', k => k.kill('SIGINT')], ['is told to stop', k => k.kill('SIGTERM')], ['loses its terminal', k => k.kill('SIGHUP')], ['is killed', k => k.kill('SIGKILL')], ['crashes', k => k.kill('SIGABRT')], ['quits, and the program won\'t listen', k => k.stdin.end('x'), { STUBBORN: '1' }], ['is killed, and the program won\'t listen', k => k.kill('SIGKILL'), { STUBBORN: '1' }]].map(([name, end, env]) => t.test(name, async () => { const k = await started(env); assert.ok(await until(() => /is ready/.test(k.out)), k.out); const all = await pids(k.port); assert.ok(all.every(alive)); end(k); await k.gone; assert.ok(await until(() => !all.some(alive)), 'still running: ' + all.filter(alive)); }))); });
  test('the script that watches over a program works in every shell here', posix, async () => {
    const script = /const WATCH: &str = r#"(.*?)"#/.exec(readFileSync(join(root, 'rust/server/src/engines.rs'), 'utf8'))[1];
    await Promise.all(['/bin/sh', '/bin/dash', '/bin/bash', '/bin/busybox'].filter(existsSync).flatMap(sh => ['', 'done\n'].map(async told => {
      const k = spawn('sleep', ['60'], { detached: true, stdio: 'ignore' }); kids.add(k); const w = spawn(sh, [...(sh.endsWith('busybox') ? ['sh'] : []), '-c', script], { stdio: ['pipe', 'ignore', 'inherit'] }); w.stdin.end(k.pid + '\n' + told); await new Promise(r => w.once('exit', r)); await wait(100);
      assert.equal(k.signalCode, told ? null : 'SIGTERM', `${sh}, ${told ? 'told to leave it' : 'server gone'}`); k.kill();
    })));
  });
  test('a program that is already running is shared and never stopped', posix, async () => {
    const p = port++, other = spawn(bin, [String(p)], { stdio: 'ignore' }); kids.add(other); assert.ok(await until(() => pids(p))); const [pid, helper] = await pids(p); const k = await started({}, bin, p); await wait(1300); assert.equal(k.out, ''); k.stdin.end('x'); await k.gone; assert.equal((await pids(p))[0], pid); process.kill(helper); other.kill();
  });
  test('a program that can\'t start or gives up is mentioned once, and the server carries on', posix, async () => {
    const a = await started({ GIVE_UP: '1' }), b = await started({}, join(tmp, 'no-such-program')); assert.ok(await until(() => a.out && b.out)); assert.equal(a.out, 'Stand-in stopped (3). Kakueki carries on without it.\n'); assert.match(b.out, /^Stand-in could not start: /); for (const k of [a, b]) { assert.equal(k.exitCode, null); k.stdin.end('x'); await k.gone; assert.match(k.out, /Stopped\.\n$/); }
  });
});
