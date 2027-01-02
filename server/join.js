// Joining this server from an app that has progress of its own. server/JOINING.md describes every route here exactly, and the Rust server follows the same page.
import { createHash, randomBytes } from 'node:crypto';
import { combine, nothing, readBackup, settle, some, sum } from './carried.js';

export const JOIN = 1, BIGGEST = 32e6, KEEP = 3, TICKET = 2 * 60000;
const HOUR = 3600000, digest = t => createHash('sha256').update('ticket:' + t).digest('hex');
// What went wrong, in words for someone who never saw a file: their app made it.
const WHY = { newer: 'This app is newer than the server, so your progress can\'t be copied until the server\'s owner updates it. Nothing has changed.', big: 'You have more progress than this server can accept. Nothing has changed.' }, DAMAGED = 'Your progress didn\'t reach the server properly. Nothing has changed, so please try again.';
const COLUMNS = { cards: 'item,skill,s,d,last,due,reps,lapses,rating', reviews: 'id,item,skill,rating,ts,gap,source', journeys: 'id,best,total,times,last', scenes: 'id,ending,times,last', watched: 'id,what,v,ts', writing: 'item,stage,clean,tries,ts', wallet: 'key,amount,ts', express: 'scope,tier,even,final,par,splits,board,runs,last', rooms: 'place,name,look,things,ts', exams: 'id,level,ts,seconds,result' };

export function createJoin({ db, sql, tx, Fail, version, exported, moves, course, name, original, signIn, loading, rooms, stamps }) {
  db.exec("CREATE TABLE IF NOT EXISTS joins(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, id TEXT NOT NULL, ts INTEGER NOT NULL, how TEXT NOT NULL, before TEXT, PRIMARY KEY(user, id)) WITHOUT ROWID");
  const tickets = new Map(), tries = new Map();
  const rowsOf = u => { const r = {}; for (const [n, c] of Object.entries(COLUMNS)) r[n] = sql(`SELECT ${c} FROM ${n} WHERE user=?`).all(u); r.watched = r.watched.map(w => ({ ...w, v: JSON.parse(w.v) })); r.express = r.express.map(x => ({ ...x, splits: JSON.parse(x.splits) })); r.brought = loading.marks(u); for (const x of r.rooms) { x.look = JSON.parse(x.look); x.things = JSON.parse(x.things); } return r; };
  const save = (u, rows, was) => {
    for (const [n, c] of Object.entries(COLUMNS)) {
      // Only what's new or different is written, so joining a second time writes nothing.
      const had = new Set(was[n]), put = rows[n].filter(r => !had.has(r)); if (!put.length) continue; const cols = n === 'exams' ? c.slice(3) : c, keys = cols.split(',');
      const q = db.prepare(`INSERT ${n === 'exams' ? '' : 'OR REPLACE '}INTO ${n}(user,${cols}) VALUES(?${',?'.repeat(keys.length)})`); for (const r of put) q.run(u, ...keys.map(k => ((k === 'result' && typeof r[k] !== 'string') || ['v', 'splits', 'look', 'things'].includes(k) ? JSON.stringify(r[k]) : r[k])));
    }
  };
  const kept = u => sql('SELECT id, ts, how FROM joins WHERE user=? AND before IS NOT NULL ORDER BY ts DESC').all(u);
  function busy(u) { const now = Date.now(), t = (tries.get(u) || []).filter(x => now - x < HOUR); if (t.length >= 20) throw new Fail(429, 'That\'s a lot of tries. Wait an hour, then try again. Nothing has changed.'); tries.set(u, [...t, now]); }
  return {
    status: () => ({ join: JOIN, ...(name() && { name: name() }) }),
    routes: {
      'GET /api/join': ({ user }) => ({ join: JOIN, name: name(), version, mine: sum(rowsOf(user.id)), course: { ...course(), original: original() }, kept: kept(user.id) }),
      // how: "combine" keeps the best of both. "replace" puts the app's progress in place of what's here. Everything happens in one go, or nothing does.
      'POST /api/join': ({ user, body }) => {
        const { id, how } = body; if (!/^[\w-]{8,64}$/.test(id || '') || !['combine', 'replace'].includes(how) || typeof body.file !== 'string') throw new Fail(400, DAMAGED);
        const done = () => ({ ok: true, mine: sum(rowsOf(user.id)) }); if (sql('SELECT 1 FROM joins WHERE user=? AND id=?').get(user.id, id)) return { ...done(), again: true }; // sent twice, because the first answer got lost
        busy(user.id); const got = readBackup(body.file, (_, code) => new Fail(400, WHY[code] || DAMAGED));
        tx(() => {
          const was = rowsOf(user.id), any = some(was), rows = combine(how === 'replace' ? nothing() : was, got, { moves: moves() }), set = JSON.parse(sql('SELECT settings FROM users WHERE id=?').get(user.id).settings);
          sql('INSERT INTO joins VALUES(?,?,?,?,?)').run(user.id, id, Date.now(), how, any ? JSON.stringify(exported(user)) : null);
          for (const old of kept(user.id).slice(KEEP)) sql('UPDATE joins SET before=NULL WHERE user=? AND id=?').run(user.id, old.id);
          if (how === 'replace') for (const n of Object.keys(COLUMNS)) sql(`DELETE FROM ${n} WHERE user=?`).run(user.id);
          save(user.id, rows, how === 'replace' ? nothing() : was); loading.setMarks(user.id, rows.brought); rooms.grant(user.id); rooms.check(user.id); stamps.take(user.id, got.stamps, { moves: moves(), why: DAMAGED }); const next = settle(set, got.settings, rowsOf(user.id).wallet, how === 'replace'); if (body.lessons === 'original' && original()) next.lessons = 'original'; else if (body.lessons === 'server') delete next.lessons;
          sql('UPDATE users SET settings=? WHERE id=?').run(JSON.stringify(next), user.id);
        });
        return done();
      },
      // What was here before someone joined. They can save it, or send it back with "replace".
      'GET /api/join/kept': ({ user, url, res }) => {
        const r = sql('SELECT before FROM joins WHERE user=? AND id=?').get(user.id, url.searchParams.get('id') || ''); if (!r?.before) throw new Fail(404, 'That backup is gone.');
        res.setHeader('Content-Disposition', 'attachment; filename="kakueki-before-joining.json"'); return JSON.parse(r.before);
      },
      // The app signs in on its own pages, then opens the server's. A ticket takes the sign-in across: it works once, and for two minutes.
      'POST /api/join/ticket': ({ user }) => {
        const now = Date.now(); let mine = 0; for (const [k, t] of tickets) if (t.until < now || (t.user === user.id && ++mine >= 5)) tickets.delete(k);
        const ticket = randomBytes(32).toString('hex'); tickets.set(digest(ticket), { user: user.id, until: now + TICKET }); return { ticket };
      },
      'POST /api/join/arrive': ({ body, res }) => {
        const k = digest(String(body.ticket || '')), t = tickets.get(k); tickets.delete(k); const u = t && t.until >= Date.now() && sql('SELECT name FROM users WHERE id=?').get(t.user);
        if (!u) throw new Fail(401, 'That sign-in has run out. Sign in with your name and password instead.'); signIn(t.user, res); return { ok: true, name: u.name };
      },
    },
  };
}

// How a server's course differs from the one that came with it. Both are this server's own, so a different version of Kakueki never looks like a customized course.
export function differs(plain, live, most = 50) {
  const stop = s => ({ id: s.id, line: s.line, name: s.name, jp: s.jp }), look = (c, s) => JSON.stringify([s.name, s.jp, s.lessons, s.items.map(i => c.byId.get(i))]), was = new Map(plain.stations.map(s => [s.id, s])), now = new Map(live.stations.map(s => [s.id, s]));
  const all = { added: live.stations.filter(s => !was.has(s.id)), changed: live.stations.filter(s => was.has(s.id) && look(live, s) !== look(plain, was.get(s.id))), off: plain.stations.filter(s => !now.has(s.id)) };
  const told = c => new Map([...c.journeys, ...Object.values(c.spoken || {}).filter(Array.isArray).flat()].filter(x => x?.id).map(x => [x.id, JSON.stringify(x)])), a = told(plain), b = told(live), stories = [...new Set([...a.keys(), ...b.keys()])].filter(k => a.get(k) !== b.get(k)).length;
  return { version: live.course.version, etag: live.etag, ...Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.slice(0, most).map(stop)])), more: Object.fromEntries(Object.entries(all).map(([k, v]) => [k, Math.max(0, v.length - most)])), stories };
}
