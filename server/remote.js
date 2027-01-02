// Using this server away from home. A small program beside it (remote/, named by KAKUEKI_REMOTE) holds the encrypted connections and knows which devices are
// approved. This looks after that program and what the owner and each person chose. Without the program nothing here exists, and no page mentions it.
import { spawn } from 'node:child_process'; import { randomBytes, timingSafeEqual } from 'node:crypto'; import { hostname } from 'node:os'; import { isIP } from 'node:net'; import { mkdirSync } from 'node:fs'; import { join } from 'node:path';
import { fromHome, mainAddress, whereabouts } from './home.js';
import { CARRIED, carry } from './carrier.js';

export const PORT = 4650, MOST = 20; // devices for each person
// From away a device can sync, and nothing else. The server's pages and everything for its owner stay at home.
export const AWAY = new Set([...CARRIED, 'POST /api/report', 'GET /api/reports/mine']);
const ID = /^[0-9a-f]{64}$/, said = name => String(name || '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 40);

// Runs the program. Each question is a line of JSON with a number, and its answer has the same number. Anything without one is news.
function beside(program, args, { env = {}, news = () => {}, gone = () => {} } = {}) {
  const { PATH, HOME, SystemRoot, TMPDIR, TEMP } = process.env, waiting = new Map(); let n = 0, rest = '', out = false, done; const ended = new Promise(r => { done = r; });
  const p = spawn(program, args, { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true, env: { PATH, HOME, SystemRoot, TMPDIR, TEMP, ...env } });
  const end = () => { if (out) return; out = true; for (const w of waiting.values()) w({ error: 'it stopped' }); waiting.clear(); done(); gone(); };
  p.on('error', end); p.on('exit', end); p.stdin.on('error', () => {}); p.stdout.setEncoding('utf8');
  p.stdout.on('data', d => { rest += d; if (!d.includes('\n')) return; const l = rest.split('\n'); rest = l.pop(); for (const x of l) { let m; try { m = JSON.parse(x); } catch { continue; } if (waiting.has(m.n)) { waiting.get(m.n)(m); waiting.delete(m.n); } else news(m); } });
  return {
    get out() { return out; },
    ask: (what, more = {}, wait = 5000) => new Promise(r => { if (out) return r({ error: 'it stopped' }); const id = ++n, t = setTimeout(() => { waiting.delete(id); r({ error: 'no answer' }); }, wait); waiting.set(id, m => { clearTimeout(t); r(m); }); p.stdin.write(JSON.stringify({ ...more, do: what, n: id }) + '\n'); }),
    async stop() { p.stdin.end(); const t = setTimeout(() => p.kill('SIGKILL'), 4000); await ended; clearTimeout(t); },
  };
}

// What's wrong with a home's address on the internet, or null. The page checks the same things first (client/server-away.js).
export function addressTrouble(s) {
  const four = s.split('.').map(Number), v = isIP(s), name = s.length < 254 && /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])?$/.test(s);
  if (s === 'localhost' || /\.(local|lan|home|internal|localhost|home\.arpa)$/.test(s) || (v === 4 && ([0, 10, 127].includes(four[0]) || (four[0] === 192 && four[1] === 168) || (four[0] === 172 && four[1] > 15 && four[1] < 32) || (four[0] === 169 && four[1] === 254))) || (v === 6 && /^(::|f[cd]|fe[89ab])/.test(s))) return 'That address only works inside your home. Use the one your router shows for the internet.';
  return v || name ? null : 'Enter a name or an address, without https:// or a slash.';
}

// conf.remote: the owner's choices, kept in server.json. extra: more for the program to be started with, in tests.
export function createRemote({ db, sql, Fail, dataDir, program, extra = [], conf, save, address }) {
  // The column isn't called "user", because resets and bringing someone back from a backup go through every table that has one. Which devices are approved is for the list in use alone.
  db.exec('CREATE TABLE IF NOT EXISTS remote_devices(id TEXT PRIMARY KEY, person INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, name TEXT NOT NULL, ts INTEGER NOT NULL) WITHOUT ROWID');
  const r = conf.remote = { on: null, invited: !sql('SELECT 1 FROM users').get(), port: PORT, out: null, ours: false, asked: false, moved: 0, ...conf.remote }, dir = join(dataDir, 'remote'), proof = randomBytes(32).toString('hex');
  let p = null, me = null, opening = null, ip = null, busy = false, seen = {}, stopped = false, fails = 0, again = 0, last = Promise.resolve();
  const rows = () => sql('SELECT d.*, u.name who FROM remote_devices d JOIN users u ON u.id=d.person ORDER BY d.ts').all(), outside = () => (r.out ? `${isIP(r.out) === 6 ? `[${r.out}]` : r.out}:${r.port}` : ''), keep = o => { Object.assign(r, o); save(); };
  const turns = fn => { const now = last.then(fn, fn); last = now.catch(() => {}); return now; }; // one change at a time

  function news(m) {
    if (!m.router) return; opening = m.router.opening; if (opening !== 'open') return; ip = m.router.ip;
    // An address the router gave us follows the router. One that the owner typed is theirs.
    if (!r.out || (r.ours && r.out !== ip)) { keep({ moved: r.out ? Date.now() : 0, out: ip, ours: true }); p?.ask('out', { out: outside() }); }
  }
  // Only devices on both lists stay. So nobody comes back with an old backup, and nobody stays after their account is gone.
  async function tidy() { const a = await p?.ask('devices'); if (!a?.devices) return; const ours = new Set(rows().map(d => d.id)); await Promise.all(Object.keys(a.devices).filter(id => !ours.has(id)).map(id => p?.ask('remove', { id }))); seen = a.devices; }
  // tries: a server that restarts may find that the one before it is still letting go of the port.
  async function start(tries = 1) {
    clearTimeout(again); if (!r.on || p || stopped || !address()) return; mkdirSync(dir, { recursive: true, mode: 0o700 });
    for (; tries > 0; tries--) {
      let heard; const first = new Promise(ok => { heard = ok; }), gone = () => { heard({}); if (p !== one) return; p = me = null; console.error('The part that lets devices in from away has stopped.'); if (r.on && !stopped) { again = setTimeout(() => turns(() => start()), Math.min(300000, 2000 * 2 ** fails++)); again.unref(); } };
      const one = beside(program, ['serve', '--data', dir, '--server', `127.0.0.1:${address().port}`, '--port', String(r.port), ...(r.out ? ['--out', outside()] : []), ...extra], { env: { KAKUEKI_REMOTE_PROOF: proof }, news: m => (m.home || m.busy ? heard(m) : news(m)), gone }), m = await Promise.race([first, new Promise(ok => { setTimeout(ok, 10000, {}).unref(); })]); busy = !!m.busy;
      if (m.home) { p = one; me = { id: m.home }; opening = null; await tidy(); if (r.asked) { opening = 'asking'; await p?.ask('open'); } setTimeout(() => { if (p === one) fails = 0; }, 60000).unref(); return; }
      await one.stop(); if (tries > 1) await new Promise(ok => { setTimeout(ok, 1000); });
    }
  }
  // Ends every connection from away at once.
  async function stop() { clearTimeout(again); const one = p; p = me = null; await one?.stop(); }
  const shut = async () => !(r.asked && p) || !!(await p.ask('shut', {}, 10000)).closed;
  async function remove(id, person) { const d = sql('SELECT * FROM remote_devices WHERE id=?').get(String(id)); if (!d || (person && d.person !== person)) return false; sql('DELETE FROM remote_devices WHERE id=?').run(d.id); await p?.ask('remove', { id: d.id }); return true; }

  // The owner hears that it works, and which devices can connect. When somebody else's phone was used, or that it was away from home, is never told, not even to the owner.
  async function view() {
    const a = await p?.ask('devices', {}, 1500); if (a?.devices) seen = a.devices; const net = whereabouts(), all = rows(), heard = (d, what) => (seen[d.id]?.[what] || 0) * 1000, owner = sql('SELECT min(id) id FROM users').get().id, last = all.filter(d => d.person === owner && heard(d, 'away')).sort((a, b) => heard(b, 'away') - heard(a, 'away'))[0];
    if (r.moved && all.every(d => heard(d, 'seen') > r.moved)) keep({ moved: 0 }); // they have all heard the new one
    return { on: r.on, invited: r.invited, port: r.port, computer: hostname().split('.')[0], address: net.docker ? null : await mainAddress(net.home), out: r.out, canOpen: !net.docker, opening, moved: !!isIP(r.out || '') && (!!r.moved || (opening === 'open' && r.out !== ip)), busy, ready: all.length, used: all.some(d => heard(d, 'away')), last: last ? { name: last.name, ts: heard(last, 'away') } : null, devices: all.map(d => ({ id: d.id, name: d.name, person: d.who, added: d.ts })) };
  }
  // What the owner can do. Anything that lets more in has to be done at home.
  async function change(body, req) {
    const home = () => { if (req.device || !fromHome(req)) throw new Fail(403, 'Do this on the server\'s computer, or on a device that\'s on your home network.'); };
    if (body.do === 'invited') keep({ invited: true });
    else if (body.do === 'remove') { if (!await remove(body.id)) throw new Fail(404, 'That device is gone already.'); }
    else if (body.do === 'open') { home(); if (!p) throw new Fail(409, 'Turn this on first.'); if (whereabouts().docker) throw new Fail(400, 'Kakueki runs in Docker here, so it can\'t ask your router.'); keep({ asked: true }); opening = 'asking'; await p.ask('open', {}, 10000); }
    else if (body.on === true) { home(); if (!r.on) opening = null; keep({ on: true, invited: true }); await start(); }
    else if (body.on === false) { const closed = await shut(); await stop(); busy = false; opening = closed ? null : 'silent'; keep({ on: false, invited: true, asked: false }); }
    else if (body.out !== undefined) { home(); const out = String(body.out).trim().toLowerCase().replace(/^\[(.*)\]$/, '$1'), wrong = addressTrouble(out); if (wrong) throw new Fail(400, wrong); keep({ out, ours: r.ours && out === r.out, moved: 0 }); await p?.ask('out', { out: outside() }); }
    else if (body.port !== undefined) { home(); if (!Number.isInteger(body.port) || body.port < 1024 || body.port > 65535) throw new Fail(400, 'Pick a port from 1024 to 65535.'); if (body.port !== r.port) { await shut(); await stop(); keep({ port: body.port }); await start(); } }
    else throw new Fail(400, 'That wasn\'t clear.'); return view();
  }
  return {
    get on() { return !!(r.on && p); }, view, remove, change: (body, req) => turns(() => change(body, req)), forget: () => turns(tidy), ofPerson: u => sql('SELECT id FROM remote_devices WHERE person=?').all(u).map(d => d.id),
    start: () => turns(() => start(8)), close: () => { stopped = true; return turns(stop); },
    // Which approved device is asking, or null for everyone at home. Only the program knows the proof.
    device(req) { const a = Buffer.from(String(req.headers['x-kakueki-proof'] || '')), b = Buffer.from(proof); return a.length === b.length && timingSafeEqual(a, b) ? String(req.headers['x-kakueki-device']) : null; },
    async allow(user, id, name) {
      if (!ID.test(id)) throw new Fail(400, 'Something was missing from that. Reload the page, then try again.'); if (sql('SELECT count(*) n FROM remote_devices WHERE person=? AND id<>?').get(user.id, id).n >= MOST) throw new Fail(409, 'You have too many devices set up for this. Ask the server\'s owner to remove one.');
      const called = said(name) || 'A device', home = me?.id, a = await p?.ask('allow', { id, name: called }); if (a?.error === 'not a key') throw new Fail(400, 'Something was missing from that. Reload the page, then try again.'); if (!a || a.error) throw new Fail(502, 'That didn\'t work. Please try again.');
      sql('INSERT INTO remote_devices VALUES(?,?,?,?) ON CONFLICT DO UPDATE SET person=excluded.person, name=excluded.name').run(id, user.id, called, Date.now()); return { id: home, at: a.at, out: r.out ? [outside()] : [] };
    },
  };
}

// The other end, for the desktop app: its own connection to a server it has joined. The phone apps do this in their own code, with the same program inside.
export function createAway({ program, dataDir, extra = [], name = hostname().split('.')[0] }) {
  const dir = join(dataDir, 'away'); let p = null, known = null;
  const run = () => { if (!p || p.out) { mkdirSync(dir, { recursive: true, mode: 0o700 }); p = beside(program, ['talk', '--data', dir, ...extra]); p.ask('open'); } return p; };
  return {
    // {} asks how things are. { server } remembers one that has just approved this device, and null forgets it.
    async remote({ server }) {
      if (server) { const a = await run().ask('remember', { server }); if (a.error) return a; await run().ask('open'); } else if (server === null) await run().ask('forget', {}, 8000);
      const { n: _, body, ...s } = await run().ask('state'), { id } = await run().ask('id'); known = !!s.server; return id ? { id, name: said(name), ...s } : {};
    },
    async carry(body, o = {}) {
      known ??= !!(await run().ask('state')).server; if (!known || !AWAY.has(`${body.method} ${body.path}`)) return carry(body, o); const wait = o.wait || 120000;
      const a = await run().ask('ask', { url: body.url, method: body.method, path: body.path, cookie: body.cookie, body: body.method === 'POST' ? String(body.body ?? '{}') : '', wait }, wait + 8000);
      if (a.failed === 'away' || a.error === 'it stopped') return carry(body, o); // it was never sent, or the same request is safe to send again, so the ordinary way is next
      if (a.failed || a.error) return { failed: a.failed || 'timeout' }; let to = body.url; try { to = new URL(a.location || '/', body.url).href; } catch {} return { status: a.status, url: to, body: a.body, cookie: a.cookie };
    },
    close: () => p?.stop(),
  };
}
