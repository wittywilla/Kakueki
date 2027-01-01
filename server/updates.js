// Finds and prepares new versions from GitHub. start.mjs puts a prepared version in place, and takes it out again if it won't start.
// Channels match the project's branches (docs/RELEASE-CHANNELS.md). alpha, beta and stable follow releases; testing and nightly follow their branch.
import { spawn } from 'node:child_process';
import { accessSync, constants, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { gunzipSync } from 'node:zlib';

export const CHANNELS = ['stable', 'beta', 'alpha', 'nightly', 'testing'];
const REPO = 'wittywilla/Kakueki', RANK = { alpha: 0, beta: 1, stable: 2 }, MAX = 300e6;
export function parseVersion(v) { const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-(alpha|beta))?$/.exec(v || ''); return m && { n: [+m[1], +m[2], +m[3]], kind: m[4] || 'stable' }; }
export function newer(a, b) { const x = parseVersion(a), y = parseVersion(b); if (!x || !y) return false; for (let i = 0; i < 3; i++) if (x.n[i] !== y.n[i]) return x.n[i] > y.n[i]; return RANK[x.kind] > RANK[y.kind]; }

// A small tar reader. It keeps plain files only and refuses any path that would leave the folder.
export function untar(buf, dest) {
  const str = (o, n) => { const s = buf.subarray(o, o + n), z = s.indexOf(0); return s.subarray(0, z < 0 ? n : z).toString(); }; let long = null, n = 0;
  for (let o = 0; o + 512 <= buf.length && buf[o];) {
    const size = parseInt(str(o + 124, 12).trim() || '0', 8), type = String.fromCharCode(buf[o + 156] || 48), body = buf.subarray(o + 512, o + 512 + size), pre = str(o + 345, 155);
    if (!Number.isFinite(size) || o + 512 + size > buf.length) throw new Error('The download is damaged.');
    const full = long || (pre ? pre + '/' : '') + str(o, 100), mode = parseInt(str(o + 100, 8).trim() || '0', 8); o += 512 + Math.ceil(size / 512) * 512;
    if (type === 'x') { long = /\d+ path=([^\n]*)\n/.exec(body.toString())?.[1] || null; continue; } if (type === 'g') continue; if (type === 'L') { long = body.toString().replace(/\0.*$/s, ''); continue; } long = null;
    const parts = full.split('/').slice(1); if (type !== '0' || !parts.join('')) continue;
    if (parts.some(p => !p || p === '.' || p === '..' || /[\\:]/.test(p))) throw new Error('The download has an unsafe path in it.');
    const f = join(dest, ...parts); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, body, { mode: mode & 0o100 ? 0o755 : 0o644 }); n++;
  }
  return n;
}
const freePort = () => new Promise((ok, no) => { const s = createServer().once('error', no).listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });

export function createUpdates({ root, db, api = 'https://api.github.com', files = 'https://codeload.github.com' }) {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')), buildFile = join(root, '.build.json'), build = existsSync(buildFile) ? JSON.parse(readFileSync(buildFile, 'utf8')) : {}, area = join(root, '.update');
  const get = async (p, none) => { const r = await fetch(`${api}/repos/${REPO}/${p}`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'kakueki' }, signal: AbortSignal.timeout(15000) }).catch(() => { throw new Error('Couldn\'t reach GitHub. Check the internet connection, then try again.'); }); if (r.status === 404 && none !== undefined) return none; if (r.status === 403 || r.status === 429) throw new Error('GitHub is limiting requests from here. Try again in an hour.'); if (!r.ok) throw new Error(`GitHub answered with an error (${r.status}).`); return r.json(); };
  // Why this copy can't update itself, if it can't.
  const blocked = () => {
    if (process.env.KAKUEKI_DESKTOP === '1') return 'To update the desktop app, download the new version and put it in place of this one. Your progress stays where it is.';
    if (existsSync(join(root, '.git'))) return 'This copy is a Git checkout. Update it with Git instead.';
    if (process.env.KAKUEKI_STARTER !== '1') return 'This copy wasn\'t started with the start file, so it can\'t replace itself. The install guide has the steps for Docker and systemd.';
    try { accessSync(root, constants.W_OK); } catch { return 'Kakueki can\'t write to its own folder.'; } return null;
  };
  async function check(channel) {
    if (!CHANNELS.includes(channel)) throw new Error('No such channel.');
    if (channel in RANK) {
      const all = (await get('releases?per_page=50', [])).filter(r => !r.draft && parseVersion(r.tag_name) && RANK[parseVersion(r.tag_name).kind] >= RANK[channel]), best = all.reduce((a, r) => (!a || newer(r.tag_name, a.tag_name) ? r : a), null);
      if (!best) return { none: true }; if (!newer(best.tag_name, pkg.version)) return { current: true };
      return { version: best.tag_name.slice(1), ref: 'refs/tags/' + best.tag_name, notes: String(best.body || '').slice(0, 6000), date: best.published_at };
    }
    const c = await get('commits/' + channel, null); if (!c) return { none: true }; if (c.sha === build.commit) return { current: true };
    // Never step back: anything here that the branch doesn't have yet means this copy is ahead of it. Merge commits carry nothing of their own.
    const diff = await get(`compare/${c.sha}...${build.commit || 'v' + pkg.version}`, null);
    if (diff && (diff.behind_by === 0 || diff.commits.some(x => x.parents.length < 2))) return { current: true };
    return { version: `${channel} ${c.sha.slice(0, 7)}`, ref: c.sha, commit: c.sha, notes: c.commit.message.split('\n')[0].slice(0, 200), date: c.commit.committer.date };
  }
  // Runs the new version by itself, on a copy of the database, before anything is replaced.
  async function tryOut(dir) {
    const data = mkdtempSync(join(tmpdir(), 'kakueki-try-')); let kid, said = '';
    try {
      db.prepare('VACUUM INTO ?').run(join(data, 'kakueki.db')); const port = await freePort(), { CONTENT_DIR, HOST, ...env } = process.env;
      kid = spawn(process.execPath, [join(dir, 'server/index.js')], { env: { ...env, DATA_DIR: data, PORT: String(port), HOST: '127.0.0.1', VOICE_ENGINES: '0', KAKUEKI_STARTER: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
      for (const s of [kid.stdout, kid.stderr]) s.on('data', d => { said = (said + d).slice(-2000); }); let gone = false; kid.on('exit', () => { gone = true; }); kid.on('error', () => { gone = true; });
      for (let i = 0; i < 80 && !gone; i++) { await new Promise(r => setTimeout(r, 250)); const r = await fetch(`http://127.0.0.1:${port}/api/status`, { signal: AbortSignal.timeout(2000) }).catch(() => null); if (r?.ok && !gone) return; }
      console.error('The new version did not start:\n' + said); throw new Error('The new version didn\'t start properly, so nothing was changed. The log has the details.');
    } finally { if (kid && kid.exitCode === null) { const done = new Promise(r => kid.once('exit', r)); kid.kill(); await Promise.race([done, new Promise(r => setTimeout(r, 3000))]); } rmSync(data, { recursive: true, force: true, maxRetries: 5 }); }
  }
  async function prepare(channel) {
    const why = blocked(); if (why) throw new Error(why); const u = await check(channel); if (!u.ref) throw new Error('There\'s nothing new on this channel.');
    const r = await fetch(`${files}/${REPO}/tar.gz/${u.ref}`, { headers: { 'user-agent': 'kakueki' }, signal: AbortSignal.timeout(180000) }).catch(() => null); if (!r?.ok) throw new Error('The download didn\'t finish. Try again.');
    const parts = []; let n = 0; for await (const c of r.body) { n += c.length; if (n > MAX) throw new Error('The download is far bigger than it should be.'); parts.push(c); }
    const next = join(area, 'next'); rmSync(next, { recursive: true, force: true }); mkdirSync(next, { recursive: true });
    try {
      let tar; try { tar = gunzipSync(Buffer.concat(parts), { maxOutputLength: MAX }); } catch { throw new Error('The download is damaged. Try again.'); } untar(tar, next);
      const p = existsSync(join(next, 'package.json')) && JSON.parse(readFileSync(join(next, 'package.json'), 'utf8')); if (p?.name !== 'kakueki' || !existsSync(join(next, 'server/index.js')) || !existsSync(join(next, 'start.mjs'))) throw new Error('That download isn\'t a version of Kakueki this one can switch to.');
      writeFileSync(join(next, '.build.json'), JSON.stringify({ channel, commit: u.commit || null })); await tryOut(next); writeFileSync(join(area, 'ready'), u.version);
    } catch (e) { rmSync(next, { recursive: true, force: true }); throw e; }
    return u;
  }
  return { version: pkg.version, commit: build.commit || null, blocked, check, prepare, canGoBack: () => !blocked() && existsSync(join(area, 'previous/package.json')), goBack: () => writeFileSync(join(area, 'go-back'), '') };
}
