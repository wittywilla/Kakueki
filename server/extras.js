// Extra voices and speech recognition, fetched by the server itself. On a Mac, a browser marks everything it downloads, and macOS then stops each program and
// library inside one at a time. A file the server fetches isn't marked. Every byte is checked against the fingerprint this version expects before it's unpacked.
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statfsSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { join } from 'node:path';

// macOS comes with a tar that opens both .7z and .zip.
const untar = (file, dir) => new Promise((yes, no) => { const k = spawn('/usr/bin/tar', ['-xf', file, '-C', dir], { stdio: 'ignore' }); k.on('error', no); k.on('exit', c => (c ? no(new Error('The download couldn\'t be unpacked. Try again.')) : yes())); });
// spec: server/extras.json. dir: where they're kept, one folder for each part.
export function createExtras({ dir, spec, system = `${process.platform}-${process.arch}`, unpack = untar }) {
  const parts = Object.keys(spec || {}).filter(p => spec[p][system]), states = Object.fromEntries(parts.map(p => [p, { done: 0, error: null, fresh: false, unpacking: false }])), jobs = {};
  const home = p => join(dir, p), ready = p => existsSync(home(p));
  async function get(p) {
    const f = spec[p][system], s = states[p], file = join(dir, p + '.part'), box = join(dir, p + '.new'), hash = createHash('sha256'); let out;
    try {
      mkdirSync(dir, { recursive: true }); rmSync(box, { recursive: true, force: true }); const disk = statfsSync(dir); if (disk.bavail * disk.bsize < f.bytes + f.unpacked) throw new Error('There isn\'t enough free space on the server.');
      const r = await fetch(f.url, { headers: { 'user-agent': 'kakueki' }, signal: AbortSignal.timeout(4 * 3600e3) }).catch(() => { throw new Error('Couldn\'t reach GitHub. Check the internet connection, then try again.'); }); if (!r.ok) throw new Error(`GitHub answered ${r.status}. Try again later.`);
      out = await open(file, 'w'); for await (const b of r.body) { s.done += b.length; if (s.done > f.bytes) throw new Error('The download is damaged. Try again.'); hash.update(b); await out.write(b); } await out.close(); out = null;
      if (s.done !== f.bytes || hash.digest('hex') !== f.sha256) throw new Error('The download is damaged. Try again.');
      s.unpacking = true; mkdirSync(box); await unpack(file, box); if (!readdirSync(box).length) throw new Error('The download couldn\'t be unpacked. Try again.'); renameSync(box, home(p)); s.fresh = true; console.log(`The ${p === 'voices' ? 'extra voices are' : 'speech recognition is'} downloaded. Restart Kakueki to use ${p === 'voices' ? 'them' : 'it'}.`);
    } catch (e) { s.error = e.code === 'ENOSPC' ? 'There isn\'t enough free space on the server.' : /[a-z]\./.test(e.message) ? e.message : 'The download stopped. Try again.'; console.error(`The ${p} download failed: ${e.message}`); }
    finally { s.unpacking = false; await out?.close().catch(() => {}); rmSync(file, { force: true }); rmSync(box, { recursive: true, force: true }); }
  }
  return {
    status: () => parts.map(p => ({ part: p, ready: ready(p), busy: !!jobs[p], bytes: spec[p][system].bytes, ...states[p] })),
    download(p) { if (!parts.includes(p)) return null; if (ready(p)) return Promise.resolve(); return jobs[p] ??= (Object.assign(states[p], { done: 0, error: null }), get(p).finally(() => { delete jobs[p]; })); },
  };
}
