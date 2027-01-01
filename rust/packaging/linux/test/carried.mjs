// Puts progress where the Electron app kept it, opens the real package for the first time, and looks for it there. The old folder must not change.
// node rust/packaging/linux/test/carried.mjs --app <program> --data <where it keeps its data>
// Only on a computer that's thrown away: it makes ~/.config/Kakueki, presses Return in the app's boxes, and deletes both folders at the end. It stops if either is there already.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash, pbkdf2Sync, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { freePort, until, wait } from '../../../test/drive.mjs';
import { closeWindow } from './close.mjs';

const { values: o } = parseArgs({ options: { app: { type: 'string' }, data: { type: 'string' } } }), old = join(homedir(), '.config/Kakueki'), hex = n => randomBytes(n).toString('hex');
for (const d of [old, o.data]) if (existsSync(d)) { console.error(`FAILED: ${d} is there already, so this test won't touch it.`); process.exit(1); }
const status = port => fetch(`http://127.0.0.1:${port}/api/status`, { signal: AbortSignal.timeout(3000) }).then(r => r.json()), x = (...a) => { try { return execFileSync('xdotool', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n').filter(Boolean); } catch { return []; } }, windows = () => x('search', '--onlyvisible', '--name', '^Kakueki$');
const all = d => readdirSync(d, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => join(e.parentPath, e.name)).sort().map(f => f + ' ' + createHash('sha256').update(readFileSync(f)).digest('hex'));
let kid, code = null, said = '', server;
try {
  const port = await freePort(); server = spawn(process.execPath, [fileURLToPath(new URL('../../../../server/index.js', import.meta.url))], { stdio: 'ignore', env: { ...process.env, PORT: port, HOST: '127.0.0.1', DATA_DIR: join(old, 'data'), VOICE_ENGINES: '0' } }); await until('the old server', () => status(port));
  const salt = hex(16), r = await fetch(`http://127.0.0.1:${port}/api/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Before', salt, key: pbkdf2Sync('four quiet trains at dawn', Buffer.from(salt, 'hex'), 1000, 32, 'sha256').toString('hex'), recovery: hex(32) }) }); assert.equal(r.status, 200, await r.text());
  await new Promise(done => { server.once('exit', done); server.kill(); }); const before = all(old); assert.ok(before.some(f => f.includes('kakueki.db ')));
  if (!o.app) { console.log(`The old folder has ${before.length} files.`); } else {
    kid = spawn(o.app, [], { stdio: ['ignore', 'pipe', 'pipe'] }); for (const s of [kid.stdout, kid.stderr]) s.on('data', d => { said = (said + d).slice(-6000); }); kid.on('exit', (c, sig) => { code = c ?? sig; });
    // It says that the progress is here, in a box of its own, and waits for someone to press a button.
    const now = await until('the progress', async () => { if (code !== null) throw Object.assign(new Error(`the app stopped (${code})`), { final: true }); const s = existsSync(join(o.data, 'desktop.json')) && JSON.parse(readFileSync(join(o.data, 'desktop.json'), 'utf8')).port; const a = s && await status(s).catch(() => null); if (a) return a; for (const w of windows()) { x('windowfocus', w); x('key', 'Return'); } await wait(1500); return null; }, 60000);
    assert.equal(now.needsSetup, false, 'It started as if there had never been any progress.'); assert.deepEqual(all(old), before, 'The old folder changed.'); console.log('ok  progress from the Electron app comes over, and its folder is left as it was');
    await until('the app to stop', async () => { if (code !== null) return true; for (const w of windows()) await closeWindow(w).catch(() => {}); await wait(1000); return code !== null; }, 20000);
  }
} catch (e) { console.error('FAILED: ' + e.stack + '\n' + said); process.exitCode = 1; }
finally { server?.kill(); if (code === null) kid?.kill('SIGKILL'); await wait(300); for (const d of [old, o.data]) if (d) rmSync(d, { recursive: true, force: true }); process.exit(); }
