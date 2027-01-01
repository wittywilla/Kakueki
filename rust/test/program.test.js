// The one-file server, as someone would run it.  (build first: npm run course && cargo build -p kakueki-program)
import test, { after } from 'node:test'; import assert from 'node:assert/strict';
import { spawn } from 'node:child_process'; import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { connect } from 'node:net'; import { freePort, until, wait } from './drive.mjs'; import { ask, hex, key, plain } from './pair.mjs';
const end = process.platform === 'win32' ? '.exe' : '', tmp = mkdtempSync(join(tmpdir(), 'kakueki-one-')), exe = join(tmp, 'alone', 'kakueki-server' + end), kids = new Set(); mkdirSync(dirname(exe)); copyFileSync(join(dirname(fileURLToPath(import.meta.url)), '../target', process.env.PROFILE || 'debug', 'kakueki-server' + end), exe);
after(() => { for (const k of kids) k.kill('SIGKILL'); rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); });
function run(...words) { const k = spawn(exe, words, { cwd: dirname(exe), stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT } }); kids.add(k); k.said = ''; for (const s of [k.stdout, k.stderr]) s.on('data', d => { k.said += d; }); k.gone = new Promise(r => k.on('exit', c => { kids.delete(k); r(c); })); return k; }

test('it runs alone, keeps its data where it\'s told, and stops cleanly', async () => {
  const port = await freePort(), data = join(tmp, 'my data'), k = run('--data', data, '--port', String(port)), at = `http://127.0.0.1:${port}`; await until('the server', () => fetch(at + '/api/status').then(r => r.ok)).catch(e => { throw new Error(e.message + k.said); });
  assert.match(k.said, new RegExp(`is running at ${at}`)); for (const p of ['/', '/app.js', '/fonts/noto-sans-jp.woff2']) { const r = await fetch(at + p); assert.equal(r.status, 200, p); assert.ok((await r.arrayBuffer()).byteLength > 500, p); } assert.ok(existsSync(join(data, 'kakueki.db')));
  const other = run('--data', join(tmp, 'b'), '--port', String(port)); assert.equal(await other.gone, 1); assert.match(other.said, /can't use port \d+/); k.kill('SIGTERM'); const code = await k.gone; if (process.platform !== 'win32') assert.equal(code, 0);
});
test('it explains itself', async () => { for (const [w, code, says] of [['--help', 0, /--data/], ['--version', 0, /^\d+\.\d+\.\d+/], ['--prot', 1, /doesn't know "--prot"/]]) { const k = run(w); assert.equal(await k.gone, code); assert.match(k.said, says); } });
// A half-sent request would hold the old server for ever if it could. Progress has to come back after a restart, and go back with a restore.
test('the owner can restart it and restore a backup, and nothing of the old server is left', async () => {
  const port = await freePort(), data = join(tmp, 'owner'), k = run('--data', data, '--port', String(port)), s = { url: `http://127.0.0.1:${port}` }; await until('the server', () => fetch(s.url + '/api/status').then(r => r.ok)).catch(e => { throw new Error(e.message + k.said); });
  const salt = hex(16), me = { name: 'Owner', salt, key: key('four quiet trains', salt), recovery: hex(32) }, get = async p => { const a = await ask(s, 'GET', p); assert.equal(a.status, 200, p + a.raw); return JSON.parse(plain(a)); }, post = async (p, b) => { const a = await ask(s, 'POST', p, b); assert.equal(a.status, 200, p + a.raw); return a.json; };
  await post('/api/signup', me); await post('/api/admin/unlock', { key: me.key }); const { name } = await post('/api/admin/backup', { do: 'make' }); const item = (await get('/api/content')).items.find(i => i.kind === 'kana').id, learn = id => post('/api/reviews', { reviews: [{ id, item, skill: 'recognise', rating: 3, ts: Date.now() }] }), known = async () => (await get('/api/state')).cards.length;
  await learn('one-1'); assert.equal(await known(), 1);
  const restart = async () => {
    const was = (await get('/api/admin')).started, half = connect(port, '127.0.0.1'); half.on('error', () => {}); half.write('POST /api/reviews HTTP/1.1\r\nHost: x\r\nContent-Length: 500\r\n\r\n{"rev'); await wait(200); const t = Date.now(); await post('/api/admin/restart', {});
    await until('the new server', async () => (await get('/api/admin')).started > was, 20000); half.destroy(); return Date.now() - t;
  };
  assert.ok(await restart() < 8000, 'a request that never ends held it up'); assert.equal(await known(), 1); await post('/api/admin/unlock', { key: me.key }); await post('/api/admin/backup', { do: 'restore', name }); assert.equal(await known(), 0);
  assert.equal((await ask(s, 'POST', '/api/admin/restart', {})).status, 423, 'a restore asks for the password afresh'); await post('/api/admin/unlock', { key: me.key }); await restart(); assert.equal(await known(), 0, 'the restored progress is what the new server opens'); assert.ok((await get('/api/admin')).backups.some(b => b.name.startsWith('before-restore-'))); await learn('one-2'); assert.equal(await known(), 1); k.kill('SIGTERM'); await k.gone;
});
