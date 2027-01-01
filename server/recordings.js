// The recorded voice: one file holding every line of the course, so speech sounds the same on every device.
export const voiceKey = (text, who = 'n') => { const s = who + '|' + String(text).replace(/[\s{}]/g, ''); let a = 0xdeadbeef, b = 0x41c6ce57; for (const ch of s) { const c = ch.codePointAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0'); };
// The file: "KKVOICE1", the length of the index (4 bytes), the index, then the clips. The index has 12 bytes a clip: its key (8) and its length (4), in the clips' order.
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, renameSync, rmSync, statSync, writeSync } from 'node:fs'; import { open } from 'node:fs/promises';
import { createHash } from 'node:crypto'; import { CAST } from '../client/cast.js'; import { join } from 'node:path';
const MAGIC = Buffer.from('KKVOICE1');
export function packVoice(clips, keys, out) {
  const all = [...keys].sort(), index = Buffer.alloc(all.length * 12), head = Buffer.alloc(12), hash = createHash('sha256'), tmp = join(out, 'voice.part'), fd = openSync(tmp, 'w'); let bytes = 0;
  const put = b => { writeSync(fd, b); hash.update(b); bytes += b.length; }, file = k => join(clips, k[0], k + '.mp3');
  all.forEach((k, i) => { index.write(k, i * 12, 'hex'); index.writeUInt32LE(statSync(file(k)).size, i * 12 + 8); });
  MAGIC.copy(head); head.writeUInt32LE(index.length, 8); put(head); put(index); for (const k of all) put(readFileSync(file(k)));
  closeSync(fd); const sha256 = hash.digest('hex'), name = `kakueki-voice-${sha256.slice(0, 8)}.bin`; renameSync(tmp, join(out, name)); return { file: name, bytes, sha256, clips: all.length };
}
// Reads one voice file's index. The clips stay on disk until they're asked for. Returns null if it isn't a whole, sound file.
function openPack(path) {
  let fd; try {
    fd = openSync(path, 'r'); const total = statSync(path).size, head = Buffer.alloc(12); if (readSync(fd, head, 0, 12, 0) < 12 || !head.subarray(0, 8).equals(MAGIC)) return null;
    const n = head.readUInt32LE(8); if (n % 12 || 12 + n > total) return null; const index = Buffer.alloc(n); readSync(fd, index, 0, n, 12);
    const at = new Map(); let o = 12 + n; for (let i = 0; i < n; i += 12) { const len = index.readUInt32LE(i + 8); at.set(index.toString('hex', i, i + 8), [o, len]); o += len; } return o === total ? { path, at } : null;
  } catch { return null; } finally { if (fd !== undefined) closeSync(fd); }
}
const isPack = f => /^kakueki-voice-[0-9a-f]{8}\.bin$/.test(f), ls = d => { try { return readdirSync(d).filter(isPack); } catch { return []; } };
// file: what this version wants, from server/voice-file.json. dirs: where to look. The first is where a download is kept.
export function createRecordings({ dirs, file }) {
  let pack = null, job = null; const state = { done: 0, error: null };
  const look = () => { const found = dirs.flatMap(d => ls(d).map(f => join(d, f))).sort((a, b) => b.endsWith(file?.file) - a.endsWith(file?.file)); pack = null; for (const p of found) if ((pack = openPack(p))) break; return pack; }; look();
  async function fetchFile() {
    const [dir] = dirs, part = join(dir, 'voice.part'), hash = createHash('sha256'); mkdirSync(dir, { recursive: true }); let out;
    try {
      const r = await fetch(file.url, { headers: { 'user-agent': 'kakueki' }, signal: AbortSignal.timeout(3600e3) }).catch(() => { throw new Error('Couldn\'t reach GitHub. Check the internet connection, then try again.'); }); if (!r.ok) throw new Error(r.status === 404 ? 'The voice isn\'t on GitHub yet. Try again later.' : `GitHub answered ${r.status}. Try again later.`);
      out = await open(part, 'w'); for await (const b of r.body) { state.done += b.length; if (state.done > file.bytes) throw new Error('The download is damaged. Try again.'); hash.update(b); await out.write(b); } await out.close(); out = null;
      if (state.done !== file.bytes || hash.digest('hex') !== file.sha256) throw new Error('The download is damaged. Try again.');
      renameSync(part, join(dir, file.file)); look(); for (const f of ls(dir)) if (f !== file.file) rmSync(join(dir, f), { force: true }); console.log('The voice is ready.');
    } catch (e) { state.error = e.code === 'ENOSPC' ? 'There isn\'t enough free space on the server.' : /[a-z]\./.test(e.message) ? e.message : 'The download stopped. Try again.'; console.error('The voice download failed: ' + e.message); } finally { await out?.close().catch(() => {}); rmSync(part, { force: true }); }
  }
  return {
    ready: () => !!pack, has: (text, kana, who, exact) => !!find(text, kana, who, exact), // exact: in that very voice, not only the main one
   
    status: () => ({ ready: !!pack, current: !!pack && (!file || pack.path.endsWith(file.file)), clips: pack?.at.size || 0, bytes: file?.bytes || 0, available: !!file, busy: !!job, ...state }),
    download() { if (!file) return null; return job ??= (Object.assign(state, { done: 0, error: null }), fetchFile().finally(() => { job = null; })); },
    async read(text, kana, who) { const at = find(text, kana, who); if (!at) return null; const f = await open(pack.path, 'r'); try { const b = Buffer.alloc(at[1]); await f.read(b, 0, at[1], at[0]); return b; } finally { await f.close(); } },
  };
  function find(text, kana, who, exact) { const t = text + (kana ? '|' + kana : ''); return pack && ((Object.hasOwn(CAST, who || '') && pack.at.get(voiceKey(t, who))) || (!(exact && who && who !== 'n') && pack.at.get(voiceKey(t)))); }
}
