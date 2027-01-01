// Tries the package people get, which has no way in for tests: it looks for the window, talks to the app's own server as the page does, and closes the window like a person would.
// node rust/packaging/linux/test/released.mjs --app <program> --data <where it keeps its data> --title Kakueki [--lite]
// Needs xdotool. Turn the sound server's output into a pretend one first: this build isn't muted, but it makes no sound until someone studies.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { closeWindow } from './close.mjs';
import { until } from '../../../test/drive.mjs';

const { values: o } = parseArgs({ options: { app: { type: 'string' }, data: { type: 'string' }, title: { type: 'string' }, lite: { type: 'boolean' } } }), ok = t => console.log('ok  ' + t); let kid, said = '', code = null;
const hex = n => randomBytes(n).toString('hex'), key = (pw, salt) => pbkdf2Sync(pw, Buffer.from(salt, 'hex'), 1000, 32, 'sha256').toString('hex');
async function ask(at, method, path, body) { const r = await fetch(at.url + path, { method, headers: { ...(at.cookie && { cookie: at.cookie }), ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) }), c = r.headers.getSetCookie()[0]; if (c) at.cookie = c.split(';')[0]; return { status: r.status, json: await r.json().catch(() => null) }; }
const windows = () => { try { return execFileSync('xdotool', ['search', '--onlyvisible', '--name', `^${o.title}$`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n').filter(Boolean); } catch { return []; } };
const notes = () => JSON.parse(readFileSync(join(o.data, 'desktop.json'), 'utf8'));
async function open() {
  code = null; kid = spawn(o.app, [], { stdio: ['ignore', 'pipe', 'pipe'] }); for (const s of [kid.stdout, kid.stderr]) s.on('data', d => { said = (said + d).slice(-6000); }); kid.on('exit', (c, sig) => { code = c ?? sig; }); kid.on('error', e => { code = e.message; });
  await until('the window', () => { if (code !== null) throw Object.assign(new Error(`the app stopped (${code})`), { final: true }); return windows().length; }, 60000);
}
async function close() { for (const w of windows()) await closeWindow(w); await until('the app to stop after its window closed', () => code !== null, 20000); }
try {
  assert.ok(!existsSync(o.data), `${o.data} is there before the first start`); await open(); ok('the window opens');
  if (!o.lite) {
    const at = { url: `http://127.0.0.1:${notes().port}` }, salt = hex(16); let r = await ask(at, 'GET', '/api/status'); assert.equal(r.json.needsSetup, true); assert.equal(r.json.desktop, true);
    r = await ask(at, 'POST', '/api/signup', { name: 'Smoke', salt, key: key('four quiet trains at dawn', salt), recovery: hex(32) }); assert.equal(r.status, 200, JSON.stringify(r.json)); ok('an account can be made');
    const item = (await ask(at, 'GET', '/api/content')).json.items.find(i => i.kind === 'kana').id; r = await ask(at, 'POST', '/api/reviews', { reviews: [{ id: 'released-1', item, skill: 'recognise', rating: 3, ts: Date.now() }] }); assert.equal(r.status, 200); ok('an answer is saved');
    await close(); ok('closing the window stops it'); await open(); const again = { url: `http://127.0.0.1:${notes().port}`, cookie: at.cookie }; assert.equal(again.url, at.url); await until('the server', async () => (await ask(again, 'GET', '/api/status')).status === 200);
    const s = (await ask(again, 'GET', '/api/state')).json; assert.equal(s.user.name, 'Smoke'); assert.ok(s.cards.some(c => c.item === item)); ok('after a restart: same address, still signed in, progress kept');
  }
  await close(); if (o.lite) ok('closing the window stops it'); assert.ok(existsSync(o.data)); ok(`its data is in ${o.data}`);
} catch (e) { console.error('FAILED: ' + e.stack + '\n' + said); process.exitCode = 1; } finally { if (code === null) kid?.kill('SIGKILL'); process.exit(); }
