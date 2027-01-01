// The one-file server, as someone would run it.  (build first: npm run course && cargo build -p kakueki-program)
import test, { after } from 'node:test'; import assert from 'node:assert/strict';
import { spawn } from 'node:child_process'; import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { freePort, until } from './drive.mjs';
const end = process.platform === 'win32' ? '.exe' : '', tmp = mkdtempSync(join(tmpdir(), 'kakueki-one-')), exe = join(tmp, 'alone', 'kakueki-server' + end), kids = new Set(); mkdirSync(dirname(exe)); copyFileSync(join(dirname(fileURLToPath(import.meta.url)), '../target', process.env.PROFILE || 'debug', 'kakueki-server' + end), exe);
after(() => { for (const k of kids) k.kill('SIGKILL'); rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); });
function run(...words) { const k = spawn(exe, words, { cwd: dirname(exe), stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT } }); kids.add(k); k.said = ''; for (const s of [k.stdout, k.stderr]) s.on('data', d => { k.said += d; }); k.gone = new Promise(r => k.on('exit', c => { kids.delete(k); r(c); })); return k; }

test('it runs alone, keeps its data where it\'s told, and stops cleanly', async () => {
  const port = await freePort(), data = join(tmp, 'my data'), k = run('--data', data, '--port', String(port)), at = `http://127.0.0.1:${port}`; await until('the server', () => fetch(at + '/api/status').then(r => r.ok)).catch(e => { throw new Error(e.message + k.said); });
  assert.match(k.said, new RegExp(`is running at ${at}`)); for (const p of ['/', '/app.js', '/fonts/noto-sans-jp.woff2']) { const r = await fetch(at + p); assert.equal(r.status, 200, p); assert.ok((await r.arrayBuffer()).byteLength > 500, p); } assert.ok(existsSync(join(data, 'kakueki.db')));
  const other = run('--data', join(tmp, 'b'), '--port', String(port)); assert.equal(await other.gone, 1); assert.match(other.said, /can't use port \d+/); k.kill('SIGTERM'); const code = await k.gone; if (process.platform !== 'win32') assert.equal(code, 0);
});
test('it explains itself', async () => { for (const [w, code, says] of [['--help', 0, /--data/], ['--version', 0, /^\d+\.\d+\.\d+/], ['--prot', 1, /doesn't know "--prot"/]]) { const k = run(w); assert.equal(await k.gone, code); assert.match(k.said, says); } });
