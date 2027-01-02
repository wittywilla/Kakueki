// Runs the Node server and the Rust one side by side, for the tests that compare them.  (build first: node rust/tools/course.mjs && cargo build --example serve)
import { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
process.env.KAKUEKI_DESKTOP = '1';
const { createApp } = await import('../../server/index.js'), { packVoice, voiceKey } = await import('../../server/recordings.js');

export const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../..'), exe = join(here, '../target', process.env.PROFILE || 'debug', 'examples', 'serve' + (process.platform === 'win32' ? '.exe' : '')), tmp = mkdtempSync(join(tmpdir(), 'kakueki-rust-'));
// Everything that has files open ends before its folder goes: Windows won't delete a file that's in use, and a failed clean-up skips the ones after it.
export const kids = new Set(), apps = new Set(); after(async () => { await Promise.all([...kids].map(k => k.exitCode !== null || k.signalCode !== null || new Promise(r => { k.once('exit', r); k.kill('SIGKILL'); }))); for (const a of apps) { a.server.close(); a.server.closeAllConnections(); a.db.close(); } rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });
// A tiny voice: one line for anyone, and the same line in another person's voice.
const voice = join(tmp, 'voice'), clips = join(tmp, 'clips'), lines = [[voiceKey('はい'), 'the usual voice'], [voiceKey('はい', 'B'), 'another voice'], [voiceKey('はし|ハ\'シ'), 'with its melody']];
for (const [k, t] of lines) { mkdirSync(join(clips, k[0]), { recursive: true }); writeFileSync(join(clips, k[0], k + '.mp3'), t); } mkdirSync(voice); const packed = packVoice(clips, lines.map(l => l[0]), voice);

export async function rust(data, env = {}) {
  const kid = spawn(exe, [root, data], { env: { ...process.env, KAKUEKI_VOICE: voice, ...env }, stdio: ['ignore', 'pipe', 'inherit'] }); kids.add(kid);
  const url = await new Promise((ok, no) => { let t = ''; kid.stdout.on('data', d => { t += d; const m = /http:\/\/[\d.:]+/.exec(t); if (m) ok(m[0]); }); kid.on('exit', c => no(new Error('The Rust server stopped: ' + c))); });
  return { url, stop: () => new Promise(r => { kids.delete(kid); kid.removeAllListeners('exit'); kid.on('exit', r); kid.kill(); }) };
}
export async function node(data, more = {}) {
  mkdirSync(join(data, 'recordings'), { recursive: true }); cpSync(join(voice, packed.file), join(data, 'recordings', packed.file)); const app = createApp({ dataDir: data, voiceFile: packed, ...more }); apps.add(app); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${app.server.address().port}`, stop: async () => { apps.delete(app); app.server.close(); app.server.closeAllConnections(); app.db.close(); } };
}
// Plain requests, so paths reach the server exactly as written.
export const ask = (s, method, path, body, headers = {}) => new Promise((ok, no) => {
  const u = new URL(s.url), r = request({ host: u.hostname, port: u.port, method, path, headers: { ...(s.cookie && { cookie: s.cookie.replace(/^kakueki_\d+/, 'kakueki_' + u.port) }), ...(body !== undefined && { 'content-type': 'application/json' }), ...headers } }, a => {
    const parts = []; a.on('data', d => parts.push(d)); a.on('end', () => { const c = a.headers['set-cookie']?.[0]; if (c) s.cookie = c.split(';')[0]; const raw = Buffer.concat(parts); let json; try { json = JSON.parse(raw); } catch {} ok({ status: a.statusCode, headers: a.headers, raw, json }); });
  }); r.on('error', no); r.end(body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body));
});
// The same, except for clocks, random tokens and the last digits of long sums. Progress fades by the millisecond, so it gets a little more room.
const TIMES = new Set(['now', 'last', 'due', 'ts']), DATE = /^\d{4}-\d\d-\d\dT[\d:]{8}\.\d{3}Z$/;
export function same(a, b, at = '') {
  if (typeof a === 'number' && typeof b === 'number') { const near = TIMES.has(at.split('.').at(-1)) || /^\.?reviews\.\d+\.0$/.test(at) ? 20000 : Math.abs(a) * (at.startsWith('.progress') ? 1e-6 : 1e-9) + 1e-9; assert.ok(Math.abs(a - b) <= near, `${at}: ${a} and ${b}`); return; }
  if (a && b && typeof a === 'object' && typeof b === 'object') { assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort(), 'fields of ' + (at || 'the answer')); for (const k of Object.keys(a)) same(a[k], b[k], at + '.' + k); return; }
  if (at === '.exported') { assert.match(b, DATE); assert.ok(Math.abs(Date.parse(b) - Date.parse(a)) < 20000); return; }
  assert.equal(b, a, at);
}
const IGNORE = new Set(['date', 'connection', 'keep-alive', 'transfer-encoding', 'content-length', 'set-cookie']), heads = h => Object.fromEntries(Object.entries(h).filter(([k]) => !IGNORE.has(k)).sort());
export const plain = a => (a.headers['content-encoding'] === 'gzip' ? gunzipSync(a.raw) : a.raw), tidy = c => c?.[0].replace(/^kakueki_\d+=[0-9a-f]*/, 'kakueki=…');
export const key = (pw, salt) => pbkdf2Sync(pw, Buffer.from(salt, 'hex'), 1000, 32, 'sha256').toString('hex'), hex = n => randomBytes(n).toString('hex');

// Asks both servers the same thing, checks that they agree, and gives Node's answer. n and r come from node() and rust().
export function pair(n, r) {
  const both = async (method, path, body, headers) => { const [a, b] = [await ask(n, method, path, body, headers), await ask(r, method, path, body, headers)], what = `${method} ${path} ${JSON.stringify(body ?? '').slice(0, 80)}`; both.count++;
    try { assert.equal(b.status, a.status); assert.deepEqual(heads(b.headers), heads(a.headers)); assert.equal(tidy(b.headers['set-cookie']), tidy(a.headers['set-cookie'])); if (a.json) same(a.json, b.json); else assert.ok(plain(a).equals(plain(b)), 'the bytes differ'); } catch (e) { throw new Error(what + ': ' + e.message); } return a; };
  both.count = 0; return both;
}
