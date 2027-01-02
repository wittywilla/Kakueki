// Parental controls for each account. The rules are in client/locks.js, and server/PARENTAL.md describes every route here exactly.
// A PIN never reaches the server. Like a password, it arrives as a key worked out slowly on the device, and only a salted, memory-hard hash of that is kept.
import { createHash, timingSafeEqual } from 'node:crypto';
import { hashKey, keyMatches } from './accounts.js';
import { borrowed, fromServer, guess, isLocked, keepLocked, leaves, met, settingLock, show, stricter, tidy, waitLeft, FREE, OPEN, SAY } from '../client/locks.js';

const KEY = /^[0-9a-f]{64}$/, SALT = /^[0-9a-f]{32}$/;
export const TABLE = `CREATE TABLE IF NOT EXISTS controls(user INTEGER PRIMARY KEY REFERENCES users ON DELETE CASCADE, salt TEXT NOT NULL, pin TEXT NOT NULL, code TEXT, locks TEXT NOT NULL, most TEXT, "by" TEXT NOT NULL, since INTEGER NOT NULL, wrong INTEGER NOT NULL DEFAULT 0, until INTEGER NOT NULL DEFAULT 0, topics TEXT NOT NULL DEFAULT '[]')`;
// Databases from before there were topics get the column here, with none of them shown.
const ready = db => { db.exec(TABLE); if (!db.prepare('PRAGMA table_info(controls)').all().some(c => c.name === 'topics')) db.exec("ALTER TABLE controls ADD COLUMN topics TEXT NOT NULL DEFAULT '[]'"); };
// The same as for an account's own recovery code: about 99 random bits, so one fast hash is enough.
const codeHash = key => createHash('sha256').update('code:' + key).digest('hex'), same = (a, b) => !!a && !!b && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function createParental({ db, sql, Fail }) {
  ready(db);
  const open = new Map(); // who has given the PIN, by sign-in. In memory only, so a restart locks everything again.
  const fail = (status, text, more) => Object.assign(new Fail(status, text), { more });
  const of = id => { const r = sql('SELECT * FROM controls WHERE user=?').get(id); return r ? { ...r, locks: JSON.parse(r.locks), topics: JSON.parse(r.topics) } : null; };
  const left = (id, token) => { const o = open.get(token); return o && o.user === id ? Math.min(OPEN, o.until - Date.now()) : 0; };
  const shut = id => { for (const [t, o] of open) if (o.user === id || o.until < Date.now()) open.delete(t); };
  const need = (user, token, lock) => { const c = of(user.id); if (isLocked(c, lock) && left(user.id, token) <= 0) throw fail(423, SAY.need, { need: 'pin', lock }); };
  const must = (body, ...keys) => { for (const k of keys) if (!(k === 'salt' ? SALT : KEY).test(body[k] || '')) throw new Fail(400, SAY.missing); };
  const view = (user, token) => { const c = of(user.id); return { ...show(c, left(user.id, token), Date.now()), ...(c && { salt: c.salt }), ...(c?.code && left(user.id, token) > 0 && { codeHash: c.code }) }; }; // the hash of a code nobody could guess, so another device can keep the same one
  const count = (id, c) => { const g = guess(c, Date.now()); sql('UPDATE controls SET wrong=?, until=? WHERE user=?').run(g.next.wrong, g.next.until, id); if (g.wait) throw fail(429, SAY.wait(g.wait), { wait: g.wait }); return g; };
  async function check(user, key) {
    const c = of(user.id); if (!c) throw new Fail(409, SAY.off); if (borrowed(c)) throw fail(409, SAY.ask, { borrowed: true }); const g = count(user.id, c);
    if (!await keyMatches(key, c.pin)) { const wait = waitLeft(g.next, Date.now()); throw fail(403, wait ? SAY.wait(wait) : SAY.wrong(FREE + 1 - g.next.wrong), { wait }); }
    if (of(user.id)?.pin !== c.pin) throw new Fail(409, SAY.missing); // changed while this was being checked
    sql('UPDATE controls SET wrong=0, until=0 WHERE user=?').run(user.id);
  }
  // Turning controls on, by the person themselves or by the owner. It never takes the place of a PIN that's there.
  async function turnOn(id, body, by) {
    must(body, 'salt', 'key'); const lent = borrowed(of(id)); if (of(id) && !lent) throw new Fail(409, SAY.on); const { locks, most, topics } = lent ? stricter(of(id), body) : tidy(body), code = KEY.test(body.recovery || '') ? codeHash(body.recovery) : by === 'self' && KEY.test(body.codeHash || '') ? body.codeHash : null; if (by === 'self' && !code && !lent) throw new Fail(400, SAY.missing);
    const pin = await hashKey(body.key); if (lent) sql("DELETE FROM controls WHERE user=? AND pin=''").run(id); if (!sql('INSERT OR IGNORE INTO controls(user,salt,pin,code,locks,most,"by",since,topics) VALUES(?,?,?,?,?,?,?,?,?)').run(id, body.salt, pin, code, JSON.stringify(locks), most, by, Date.now(), JSON.stringify(topics)).changes) throw new Fail(409, SAY.on); shut(id);
  }
  const choose = (id, body) => { const c = of(id), t = tidy({ locks: body.locks ?? c.locks, most: body.most === undefined ? c.most : body.most, topics: body.topics ?? c.topics }); sql('UPDATE controls SET locks=?, most=?, topics=? WHERE user=?').run(JSON.stringify(t.locks), t.most, JSON.stringify(t.topics), id); };
  const newPin = async (id, body, code) => { const pin = await hashKey(body.key); sql('UPDATE controls SET salt=?, pin=?, wrong=0, until=0' + (code === undefined ? '' : ', code=?') + ' WHERE user=?').run(...[body.salt, pin, ...(code === undefined ? [] : [code]), id]); shut(id); };
  const routes = {
    'GET /api/controls': ({ user, token }) => view(user, token),
    'POST /api/controls/on': async ({ user, token, body }) => { await turnOn(user.id, body, 'self'); open.set(token, { user: user.id, until: Date.now() + OPEN }); return view(user, token); },
    // Whether something may be done now. The page asks before anything that only happens on the device, so the answer never comes from the page itself.
    'POST /api/controls/need': ({ user, token, body }) => { need(user, token, String(body.lock)); return { ok: true, on: !!of(user.id) }; },
    'POST /api/controls/open': async ({ user, token, body }) => { await check(user, body.key || ''); open.set(token, { user: user.id, until: Date.now() + OPEN }); return view(user, token); },
    'POST /api/controls/close': ({ user, token }) => { open.delete(token); return view(user, token); },
    'POST /api/controls/change': async ({ user, token, body }) => {
      if (!of(user.id)) throw new Fail(409, SAY.off); need(user, token, 'controls'); if (body.next === undefined) { choose(user.id, body); return view(user, token); }
      // A new PIN needs the old one again, even while things are open.
      must(body, 'salt', 'next'); await check(user, body.key || ''); await newPin(user.id, { salt: body.salt, key: body.next }, KEY.test(body.recovery || '') ? codeHash(body.recovery) : undefined); open.set(token, { user: user.id, until: Date.now() + OPEN }); return view(user, token);
    },
    'POST /api/controls/off': async ({ user, token, body }) => { await check(user, body.key || ''); sql('DELETE FROM controls WHERE user=?').run(user.id); shut(user.id); return view(user, token); },
    // Only ever adds to what's locked, so it needs no PIN. A device with controls of its own sends them when it connects.
    'POST /api/controls/stricter': ({ user, token, body }) => { const c = of(user.id); if (!c) throw new Fail(409, SAY.off); choose(user.id, stricter(c, body)); return view(user, token); },
    // The recovery code can't be guessed, so a child's wrong PINs never keep a parent waiting here.
    'POST /api/controls/forgot': async ({ user, token, body }) => {
      must(body, 'code', 'salt', 'key', 'recovery'); const c = of(user.id); if (!c) throw new Fail(409, SAY.off); if (!same(codeHash(body.code), c.code)) throw new Fail(403, SAY.code);
      await newPin(user.id, body, codeHash(body.recovery)); open.set(token, { user: user.id, until: Date.now() + OPEN }); return view(user, token);
    },
  };
  return {
    need, routes, view, on: id => !!of(id),
    settings(user, token, was, patch) { const c = of(user.id), lock = settingLock(c, was, patch); if (lock) need(user, token, lock); },
    link: (user, token, was, link) => { if (leaves(was, link)) need(user, token, 'server'); },
    // Settings that came with progress from another device.
    keep: (user, token, was, next) => (left(user.id, token) > 0 ? next : keepLocked(of(user.id), was, next)),
    // For the owner's page. A forgotten PIN is put right here: a new one, or controls off.
    summary: id => { const c = of(id); return c && { locks: c.locks, most: c.most, topics: c.topics, by: c.by, since: c.since }; },
    async owner(id, body) {
      if (body.do === 'on') await turnOn(id, body, 'owner'); else if (!of(id)) throw new Fail(409, SAY.off);
      else if (body.do === 'change') choose(id, body); else if (body.do === 'pin') { must(body, 'salt', 'key'); await newPin(id, body); } else if (body.do === 'off') { sql('DELETE FROM controls WHERE user=?').run(id); shut(id); } else throw new Fail(400, SAY.missing);
      return { ok: true };
    },
    // For devices that sync with this server. Nothing here helps anyone guess the PIN.
    told: id => { const c = of(id); return c ? { on: true, salt: c.salt, locks: c.locks, most: c.most, topics: c.topics, since: c.since } : { on: false }; },
    // For the desktop app, which is the device. It hears from its server, and gives back whether anything changed.
    hear(id, told) { const c = of(id), n = met(c, told); if (n === c) return false; sql('DELETE FROM controls WHERE user=?').run(id); if (n) sql('INSERT INTO controls(user,salt,pin,code,locks,most,"by",since,wrong,until,topics) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(id, n.salt, n.pin, n.code, JSON.stringify(n.locks), n.most, n.by, n.since, n.wrong, n.until, JSON.stringify(n.topics)); return true; },
    arrive: (id, guards, was, next) => fromServer(of(id), guards, was, next),
    forget: token => open.delete(token),
  };
}

// Restoring an older copy of the whole server never turns controls off. What was there just before is put back for everyone who's still there.
export function readControls(Database, file) {
  const d = new Database(file); try { return d.prepare("SELECT 1 FROM sqlite_master WHERE name='controls'").get() ? d.prepare('SELECT u.name, u.created, c.* FROM controls c JOIN users u ON u.id=c.user').all() : []; } catch (e) { console.error('Parental controls couldn\'t be read: ' + e.message); return []; } finally { d.close(); }
}
export function putControls(Database, file, rows) {
  if (!rows.length) return 0; const d = new Database(file); let n = 0;
  try {
    ready(d); for (const r of rows) { const u = d.prepare('SELECT id FROM users WHERE name=? AND created=?').get(r.name, r.created); if (u) n += d.prepare('INSERT OR REPLACE INTO controls(user,salt,pin,code,locks,most,"by",since,wrong,until,topics) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(u.id, r.salt, r.pin, r.code, r.locks, r.most, r.by, r.since, r.wrong, r.until, r.topics ?? '[]').changes; }
  } finally { d.close(); } return n;
}
