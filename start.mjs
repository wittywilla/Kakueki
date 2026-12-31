// Starts the server, and starts it again when it asks to restart. Between the two, a new version can be put in place.
// If a new version stops within its first minute, the one before it comes back.
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const RESTART = 75, KEEP = new Set(['data', 'voice', '.env', '.git', '.update', 'node_modules']);
// Windows can hold a folder for a moment after the server stops, so a move gets a few tries, then a copy.
function move(a, b) { for (let i = 0; ; i++) try { return renameSync(a, b); } catch (e) { if (i < 10) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200); continue; } cpSync(a, b, { recursive: true }); rmSync(a, { recursive: true, force: true }); return; } }
export function swapIn(root, from, to) {
  rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true }); const done = [];
  try { for (const n of readdirSync(from).filter(n => !KEEP.has(n))) { if (existsSync(join(root, n))) move(join(root, n), join(to, n)); done.push(n); move(join(from, n), join(root, n)); } }
  catch (e) { for (const n of done) { if (existsSync(join(to, n))) { rmSync(join(root, n), { recursive: true, force: true }); move(join(to, n), join(root, n)); } } throw e; }
  rmSync(from, { recursive: true, force: true });
}
// Returns true when a new version was just put in place.
export function settle(root, log = console.log) {
  const area = join(root, '.update'), at = n => join(area, n), has = n => existsSync(at(n));
  try {
    if (has('go-back')) { rmSync(at('go-back')); if (has('previous/package.json')) { swapIn(root, at('previous'), at('undone')); rmSync(at('undone'), { recursive: true, force: true }); log('Went back to the version before.'); } }
    else if (has('ready') && has('next/package.json')) { rmSync(at('ready')); swapIn(root, at('next'), at('previous')); log('The new version is in place.'); return true; }
  } catch (e) { log('The update could not be put in place: ' + e.message); }
  return false;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = dirname(fileURLToPath(import.meta.url)); let kid, stopping = false;
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { stopping = true; if (s !== 'SIGINT' || !process.stdin.isTTY) kid?.kill(s); }); // Control-C already reaches both
  for (let fresh = settle(root); ;) {
    const t = Date.now(), code = await new Promise(done => { kid = spawn(process.execPath, [join(root, 'server/index.js')], { stdio: 'inherit', env: { ...process.env, KAKUEKI_STARTER: '1' } }); kid.on('exit', (c, sig) => done(c ?? (sig ? 1 : 0))); kid.on('error', () => done(1)); });
    if (stopping) process.exit(0);
    if (code === RESTART) { fresh = settle(root); continue; }
    if (fresh && Date.now() - t < 60000 && existsSync(join(root, '.update/previous/package.json'))) { console.log('The new version stopped, so the one before it is coming back.'); (await import('node:fs')).writeFileSync(join(root, '.update/go-back'), ''); fresh = settle(root); continue; }
    process.exit(code);
  }
}
