// The files behind "which sound was off": a speech model and the program that runs it, both used on the learner's own device.
// The server fetches them once, checks every byte, and hands them to anyone signed in. Nobody's voice is ever sent here.
import { createHash } from 'node:crypto';
import { createReadStream, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { join } from 'node:path';

// spec: server/listening.json. dirs: where to look. The first is where downloads are kept.
export function createListening({ dirs, spec }) {
  const files = spec?.files || [], total = files.reduce((n, f) => n + f.bytes, 0), state = { done: 0, error: null }; let job = null;
  const find = f => dirs.map(d => join(d, f.name)).find(p => { try { return statSync(p).size === f.bytes; } catch { return false; } }), ready = () => files.length > 0 && files.every(find);
  async function fetchOne(f) {
    const [dir] = dirs, part = join(dir, f.name + '.part'), hash = createHash('sha256'); let out, n = 0; mkdirSync(dir, { recursive: true });
    try {
      const r = await fetch(f.url, { headers: { 'user-agent': 'kakueki' }, signal: AbortSignal.timeout(3600e3) }).catch(() => { throw new Error('Couldn\'t reach the download. Check the server\'s internet connection, then try again.'); });
      if (!r.ok) throw new Error(`The download site answered ${r.status}. Try again later.`);
      out = await open(part, 'w'); for await (const b of r.body) { n += b.length; state.done += b.length; if (n > f.bytes) throw new Error('The download is damaged. Try again.'); hash.update(b); await out.write(b); } await out.close(); out = null;
      if (n !== f.bytes || hash.digest('hex') !== f.sha256) throw new Error('The download is damaged. Try again.');
      renameSync(part, join(dir, f.name));
    } finally { await out?.close().catch(() => {}); rmSync(part, { force: true }); }
  }
  async function fetchAll() {
    try { for (const f of files) if (find(f)) state.done += f.bytes; else await fetchOne(f); console.log('Sound-by-sound listening is ready.'); }
    catch (e) { state.error = e.code === 'ENOSPC' ? 'There isn\'t enough free space on the server.' : /[a-z]\./.test(e.message) ? e.message : 'The download stopped. Try again.'; console.error('The listening download failed: ' + e.message); }
  }
  return {
    status: () => ({ ready: ready(), available: files.length > 0, busy: !!job, bytes: total, version: spec?.version || '', files: files.map(({ name, bytes, sha256 }) => ({ name, bytes, sha256 })), ...state }),
    download() { if (!files.length) return null; return job ??= (Object.assign(state, { done: 0, error: null }), fetchAll().finally(() => { job = null; })); },
    open(name) { const f = files.find(x => x.name === name), path = f && find(f); return path ? { bytes: f.bytes, stream: createReadStream(path) } : null; },
  };
}
