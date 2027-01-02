// Starts the parts of the trial for the tests: the real Kakueki server, a meeting point, the server's side and the app's side.
import { spawn } from 'node:child_process'; import { createHash } from 'node:crypto'; import { createServer as tcp, connect } from 'node:net'; import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { createApp } from '../../server/index.js'; import { packVoice, voiceKey } from '../../server/recordings.js';
export const ROOT = fileURLToPath(new URL('..', import.meta.url)), BIN = process.env.KAKUEKI_REMOTE || ['release', 'debug'].map(k => join(process.env.CARGO_TARGET_DIR || join(ROOT, 'target'), k, 'kakueki-remote')).find(existsSync);
export const sleep = ms => new Promise(r => setTimeout(r, ms)), K = s => createHash('sha256').update(s).digest('hex');
export const until = async (f, ms = 20000, what = 'it') => { const end = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > end) throw new Error(`${what} didn't happen in ${ms} ms`); await sleep(25); } };

// Everything a test starts is put away by it, newest first.
export function kit(t) {
  const ends = []; t.after(async () => { for (const f of ends.reverse()) await f(); }); const temp = () => { const d = mkdtempSync(join(tmpdir(), 'kk-away-')); ends.push(() => rmSync(d, { recursive: true, force: true, maxRetries: 5 })); return d; };
  function run(...args) {
    const p = spawn(BIN, args, { stdio: ['pipe', 'pipe', 'pipe'] }), said = []; let rest = '', err = ''; p.stdout.on('data', d => { rest += d; const l = rest.split('\n'); rest = l.pop(); for (const x of l) said.push(JSON.parse(x)); }); p.stderr.on('data', d => { err += d; }); p.stdin.on('error', () => {});
    const gone = new Promise(r => p.on('exit', code => r(code))); ends.push(async () => { p.kill('SIGKILL'); await gone; });
    const next = async key => { const from = said.length; return () => until(() => { const m = said.slice(from).find(x => key in x || 'error' in x); if (!m && p.exitCode !== null) throw new Error(err || 'it stopped'); return m; }, 20000, key); };
    return { p, said, gone, err: () => err, first: key => until(() => { if (p.exitCode) throw new Error(err); return said.find(x => key in x); }, 20000, key), ask: async (line, key) => { const w = await next(key); p.stdin.write(line + '\n'); return await w(); }, state: (s, ms) => until(() => said.filter(x => x.state).at(-1)?.state === s, ms, s) };
  }
  return {
    temp, run, ends,
    async kakueki({ voice } = {}) {
      const dataDir = temp(), dir = join(dataDir, 'recordings'); mkdirSync(dir, { recursive: true }); let voiceFile;
      if (voice) symlinkSync(voice, join(dir, voice.split('/').at(-1))); else { const clips = temp(), k = voiceKey('猫です'); mkdirSync(join(clips, k[0])); writeFileSync(join(clips, k[0], k + '.mp3'), Buffer.alloc(40000, 'mew')); voiceFile = { ...packVoice(clips, [k], dir), url: 'http://127.0.0.1:9/' }; }
      const app = createApp({ dataDir, allowSignup: true, ...(voiceFile && { voiceFile }) }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); ends.push(() => { app.server.close(); app.server.closeAllConnections(); app.db.close(); }); return { at: `127.0.0.1:${app.server.address().port}`, app };
    },
    async meet(...a) { const p = run('meet', ...a); return { url: (await p.first('meet')).meet, p }; },
    async home(server, meet, dir = temp(), ...a) { const p = run('home', '--data', dir, '--server', server, '--only-here', ...(meet ? ['--meet', meet] : []), ...a); await p.first('home'); return { ...p, dir, id: p.said[0].home }; },
    async join(home, name = 'Phone', dir = temp()) { const { code } = await home.ask('invite', 'code'), p = run('join', '--data', dir, '--name', name, '--only-here', code); await p.first('joined'); return dir; },
    async away(dir, ...a) { const p = run('away', '--data', dir, '--only-here', ...a), { open } = await p.first('open'); return { ...p, dir, open, ...(await browser(open)) }; },
  };
}
// Does what a browser does with cookies, and nothing more.
export async function browser(open) {
  const at = new URL(open).origin, jar = new Map(), take = r => { for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split('='); if (v) jar.set(k, v); else jar.delete(k); } return r; };
  const get = (path, o = {}) => fetch(at + path, { redirect: 'manual', signal: AbortSignal.timeout(o.wait || 30000), ...o, headers: { cookie: [...jar].map(c => c.join('=')).join('; '), ...o.headers } }).then(take);
  take(await fetch(open, { redirect: 'manual' })); return { at, jar, get, post: (path, body) => get('/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) };
}
export const account = n => ({ name: n, salt: K(n).slice(0, 32), key: K(n + 1), recovery: K(n + 2) });
// A bad line in front of something: slow, far away, and able to go quiet.
export async function slow(port, { wait = 150, rate = 64000 } = {}) {
  const all = new Set(); let quiet = false, bytes = 0, seen = 0;
  const pipe = (a, b) => { let free = 0; a.on('data', d => { bytes += d.length; const now = Date.now(); free = Math.max(free, now) + d.length / rate * 1000; a.pause(); setTimeout(() => a.resume(), Math.max(0, free - now - 50)); setTimeout(() => { if (!quiet) b.write(d); }, free - now + wait); }); a.on('close', () => setTimeout(() => b.destroy(), wait)); a.on('error', () => {}); };
  const s = tcp(a => { seen++; if (quiet) return a.destroy(); const b = connect(port, '127.0.0.1'); all.add(a).add(b); pipe(a, b); pipe(b, a); }); await new Promise(r => s.listen(0, '127.0.0.1', r));
  return { port: s.address().port, get bytes() { return bytes; }, get seen() { return seen; }, quiet: q => { quiet = q; if (q) for (const x of all) x.destroy(); if (q) all.clear(); }, close: () => { for (const x of all) x.destroy(); s.close(); } };
}
