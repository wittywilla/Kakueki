// Keeps one person's devices and this server in step. server/SYNCING.md describes every rule here exactly, and the Rust server follows the same page.
// Devices send what was done, as events. This applies them by the server's own rules and answers with every row that changed.
import { createHash, randomBytes } from 'node:crypto';
import { KINDS, MOST, ONCE } from './carried.js';
const PAGE = 20000, EVENTS = 500, TOUCHED = 20000, MINUTE = 60000, START = Date.parse('2025-01-01T00:00:00Z'), ID = /^[\w-]{8,64}$/;
// Each progress table, what names a row in it, and what's sent. The id of a test differs on each side, so a test goes by when it was.
export const TRACKED = {
  cards: ['item,skill', 'item,skill,s,d,last,due,reps,lapses,rating'], reviews: ['id', 'id,item,skill,rating,ts,gap,source'], journeys: ['id', 'id,best,total,times,last'], scenes: ['id,ending', 'id,ending,times,last'],
  writing: ['item', 'item,stage,clean,tries,ts'], wallet: ['key', 'key,amount,ts'], express: ['scope', 'scope,tier,even,final,par,splits,board,runs,last'], rooms: ['place', 'place,name,look,things,ts'], exams: ['level,ts,seconds', 'level,ts,seconds,result'],
  stamps: ['id', 'id,ts,stamp'], watched: ['id,what', 'id,what,v,ts'], brought: ['mark', 'mark'],
};
const open = { rooms: r => ({ ...r, look: JSON.parse(r.look), things: JSON.parse(r.things) }), express: r => ({ ...r, splits: JSON.parse(r.splits) }), exams: r => ({ ...r, result: JSON.parse(r.result) }), watched: r => ({ ...r, v: JSON.parse(r.v) }), stamps: r => ({ ...r, stamp: r.stamp && JSON.parse(r.stamp) }) };

const jobs = [...Object.entries(TRACKED).map(([t, [k]]) => [t, t, 'user', p => k.split(',').map(c => p + c).join('||char(10)||')]), ['users', 'settings', 'id', () => "''"]];
// Triggers note every change, whichever route made it. Deleting first, because "OR REPLACE" here would give way to an "OR IGNORE" in the statement that set it off.
function watch(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS sync_seq(id INTEGER PRIMARY KEY CHECK(id=1), n INTEGER NOT NULL, quiet INTEGER NOT NULL DEFAULT 0); INSERT OR IGNORE INTO sync_seq VALUES(1,0,0);
    CREATE TABLE IF NOT EXISTS changes(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, tab TEXT NOT NULL, key TEXT NOT NULL, seq INTEGER NOT NULL, PRIMARY KEY(user, tab, key)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS changes_seq ON changes(user, seq);
    CREATE TABLE IF NOT EXISTS synced(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, id TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY(user, id)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS setting_times(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, key TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY(user, key)) WITHOUT ROWID;`);
  const had = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='trigger'").all().map(r => r.name)), note = (user, tab, key) => `UPDATE sync_seq SET n=n+1; DELETE FROM changes WHERE user=${user} AND tab='${tab}' AND key=${key}; INSERT INTO changes SELECT ${user},'${tab}',${key},n FROM sync_seq;`;
  const loud = 'WHEN (SELECT quiet FROM sync_seq)=0';
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const [t, tab, user, key] of jobs) {
      if (had.has(`sync_${t}_new`)) continue; const at = t === 'users' ? 'UPDATE OF settings' : 'UPDATE';
      // Everything that was here before counts as changed once, so a device's first sync gets it all.
      db.exec(`INSERT OR REPLACE INTO changes SELECT ${user},'${tab}',${key('')},(SELECT n FROM sync_seq)+row_number() OVER () FROM ${t} WHERE true; UPDATE sync_seq SET n=(SELECT max(n, coalesce((SELECT max(seq) FROM changes),0)) FROM sync_seq);
        CREATE TRIGGER sync_${t}_new AFTER INSERT ON ${t} ${loud} BEGIN ${note('new.' + user, tab, key('new.'))} END; CREATE TRIGGER sync_${t}_set AFTER ${at} ON ${t} ${loud} BEGIN ${note('new.' + user, tab, key('new.'))} END;`);
      // While an account is being deleted, its rows go with it and there's nobody left to tell.
      if (t !== 'users') db.exec(`CREATE TRIGGER sync_${t}_key AFTER UPDATE ON ${t} ${loud} AND ${key('old.')}<>${key('new.')} BEGIN ${note('old.user', tab, key('old.'))} END; CREATE TRIGGER sync_${t}_gone AFTER DELETE ON ${t} ${loud} AND EXISTS(SELECT 1 FROM users WHERE id=old.user) BEGIN ${note('old.user', tab, key('old.'))} END;`);
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

// run(user, kind, body, at): the ordinary route, told when it really happened. restored: the database has just come from a backup.
export function createSync({ db, sql, tx, Fail, run, version, name, course, courseFor, line, stamps, rooms, restored, controls }) {
  watch(db); if (restored) sql("DELETE FROM secrets WHERE name='mark'").run(); sql("INSERT OR IGNORE INTO secrets VALUES('mark',?)").run(randomBytes(8).toString('hex'));
  const mark = sql("SELECT value FROM secrets WHERE name='mark'").get().value, fresh = id => sql('SELECT * FROM users WHERE id=?').get(id), seqNow = () => sql('SELECT n FROM sync_seq').get().n, tries = new Map();
  const copyOf = u => `${u.era || ''}.${mark}`, keyed = Object.fromEntries(Object.entries(TRACKED).map(([t, [k, cols]]) => [t, `SELECT ${cols} FROM ${t} WHERE user=? AND ${k.split(',').map(c => c + '=?').join(' AND ')}`]));
  const rowAt = (u, tab, key) => { if (tab === 'settings') return JSON.parse(fresh(u).settings); if (!Object.hasOwn(keyed, tab)) return null; const parts = key.split('\n'), n = TRACKED[tab][0].split(',').length; if (parts.length !== n) return null; const r = sql(keyed[tab]).get(u, ...parts); return r && (open[tab] ? open[tab](r) : r); };
  const counts = u => Object.fromEntries(Object.keys(TRACKED).map(t => [t, sql(`SELECT count(*) n FROM ${t} WHERE user=?`).get(u).n]));
  function busy(u) { const now = Date.now(), t = (tries.get(u) || []).filter(x => now - x < MINUTE); if (t.length >= 60) throw new Fail(429, 'That\'s a lot of syncing. Kakueki will try again in a minute.'); tries.set(u, [...t, now]); }
  // The rows that changed since then, and the ones the device changed itself, so both always end up the same.
  function look(u, since, touched) {
    const rows = {}, gone = [], seen = new Set(), put = (tab, key) => { const k = tab + '\n' + key; if (seen.has(k)) return; seen.add(k); const r = rowAt(u, tab, key); if (r) (rows[tab] ??= []).push(r); else gone.push([tab, key]); };
    const list = sql('SELECT tab, key, seq FROM changes WHERE user=? AND seq>? ORDER BY seq LIMIT ?').all(u, since, PAGE + 1), more = list.length > PAGE; if (more) list.pop();
    for (const [tab, key] of touched) put(tab, key); for (const c of list) put(c.tab, c.key); return { rows, gone, more, seq: more ? list.at(-1).seq : seqNow() };
  }
  // The stamps this server's owner made, which a device can't know by itself. Only sent when they've changed.
  const own = (u, had) => { const { ownStamps } = stamps.show(u), tag = createHash('sha256').update(JSON.stringify(ownStamps)).digest('hex').slice(0, 16); return tag === had ? null : { tag, ...ownStamps }; };
  const shapes = e => e && typeof e === 'object' && ID.test(e.id || '') && typeof e.kind === 'string' && Number.isFinite(e.at) && Number.isInteger(e.zone) && Math.abs(e.zone) <= 900 && e.body && typeof e.body === 'object' && !Array.isArray(e.body);
  function apply(user, e, now, shift, token) {
    if (!KINDS.has(e.kind)) return 'unknown'; if (ONCE.has(e.kind) && sql('SELECT 1 FROM synced WHERE user=? AND id=?').get(user, e.id)) return null;
    const fix = t => { const x = Math.min(now, Math.round(t + shift)); return x < START ? now : x; }, at = fix(e.at), body = { ...e.body, day: new Date(at - e.zone * MINUTE).toISOString().slice(0, 10), zone: e.zone };
    for (const k of ['reviews', 'rows']) if (Array.isArray(body[k])) body[k] = body[k].map(r => (r && Number.isFinite(r.ts) ? { ...r, ts: fix(r.ts) } : r));
    db.exec('SAVEPOINT event');
    try { run(fresh(user), e.kind, body, at, token); if (ONCE.has(e.kind)) sql('INSERT INTO synced VALUES(?,?,?)').run(user, e.id, now); db.exec('RELEASE event'); return null; }
    catch (x) { db.exec('ROLLBACK TO event; RELEASE event'); if (x.status >= 400 && x.status < 500) return 'bad'; throw x; }
  }
  return {
    // For putting in a whole copy at once. Noting 150,000 rows one by one would take far longer than saving them, so afterwards they all count as changed. Inside a transaction only.
    bulk(u, fn) {
      db.exec('PRAGMA cache_size=-65536; UPDATE sync_seq SET quiet=1'); const done = fn(); sql('DELETE FROM changes WHERE user=?').run(u);
      for (const [t, tab, user, key] of jobs) db.exec(`INSERT INTO changes SELECT ${user},'${tab}',${key('')},(SELECT n FROM sync_seq)+row_number() OVER () FROM ${t} WHERE ${user}=${+u}; UPDATE sync_seq SET n=max(n, coalesce((SELECT max(seq) FROM changes WHERE user=${+u}),0))`); db.exec('UPDATE sync_seq SET n=n+1, quiet=0; PRAGMA cache_size=-2000'); return done; // more memory for a moment, or a big index is written over and over
    },
    copyOf, counts, seqNow, look, rowAt,
    forget: u => tries.delete(u.id),
    // A new era: what devices still hold from before isn't sent without asking. why: 'reset' or 'replaced'.
    renew: (u, why) => { const now = Date.now(); sql('UPDATE users SET era=?, era_at=?, era_why=? WHERE id=?').run(randomBytes(8).toString('hex'), now, why, u); },
    routes: {
      'POST /api/sync': ({ user, body, token }) => {
        const { copy, now: theirs, events = [], pull = null } = body, seqs = pull && Number.isInteger(pull.since) && pull.since >= 0;
        if (typeof copy !== 'string' || !Number.isFinite(theirs) || !Array.isArray(events) || events.length > EVENTS || (pull && (!seqs || !Array.isArray(pull.touched) || pull.touched.length > TOUCHED || !pull.touched.every(t => Array.isArray(t) && t.length === 2 && t.every(x => typeof x === 'string' && x.length <= 500))))) throw new Fail(400, 'Something was missing from that, so nothing was synced.');
        busy(user.id); const now = Date.now(), off = now - theirs, shift = Math.abs(off) > 5 * MINUTE ? off : 0;
        return tx(() => {
          user = fresh(user.id); const mine = copyOf(user), behind = pull && pull.since > seqNow();
          if (copy !== mine || behind) { const other = behind || copy.split('.')[1] !== mark; throw Object.assign(new Fail(409, other ? 'The server went back to an earlier backup.' : user.era_why === 'reset' ? 'Your progress on the server was reset.' : 'Your progress on the server was replaced.'), { more: { reset: true, why: other ? 'restored' : user.era_why || 'replaced', at: other ? null : user.era_at, copy: mine } }); }
          const done = [], refused = []; for (const e of events) { const why = shapes(e) ? apply(user.id, e, now, shift, token) : 'bad'; if (why) refused.push({ id: String(e?.id || '').slice(0, 64), why }); else done.push(e.id); }
          if (events.length || pull) rooms.grant(user.id); // and its things for My Room, before the answer's rows are looked up
          if (events.length || pull?.since === 0) stamps.settle(user.id); // what was done offline earns its stamps here
          if (events.length) { const n = counts(user.id); if (Object.keys(MOST).some(t => n[t] > MOST[t])) throw new Fail(413, 'There\'s more progress than this server can take in, so nothing was synced.'); }
          const got = pull && look(user.id, pull.since, pull.touched), made = got && !got.more && own(user.id, pull.own);
          return { copy: mine, done, refused, now, name: name(), version, course: course(fresh(user.id)), controls: controls(user.id), ...(got && { ...got, ...(!got.more && { counts: counts(user.id) }), ...(made && { own: made }) }) };
        });
      },
      // The lessons this person follows, if they aren't the ones everybody has.
      'POST /api/sync/course': ({ user, body }) => { const tag = course(user); return !tag || tag === body.have ? { same: true, tag } : { tag, ...courseFor(user) }; },
      // A line the device has no recording of, because the owner wrote it.
      'POST /api/sync/line': ({ body }) => line(body),
    },
  };
}
