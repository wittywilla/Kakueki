// Joining this server from an app that has progress of its own. server/JOINING.md describes every route here exactly, and the Rust server follows the same page.
import { fromHome } from './home.js';
import { combine, nothing, readBackup, settle, some, sum } from './carried.js';

export const JOIN = 1, BIGGEST = 32e6, KEEP = 3;
const HOUR = 3600000;
// What went wrong, in words for someone who never saw a file: their app made it.
const WHY = { newer: 'This app is newer than the server, so your progress can\'t be copied until the server\'s owner updates it. Nothing has changed.', big: 'You have more progress than this server can accept. Nothing has changed.' }, DAMAGED = 'Your progress didn\'t reach the server properly. Nothing has changed, so please try again.';
const COLUMNS = { cards: 'item,skill,s,d,last,due,reps,lapses,rating', reviews: 'id,item,skill,rating,ts,gap,source', journeys: 'id,best,total,times,last', scenes: 'id,ending,times,last', watched: 'id,what,v,ts', writing: 'item,stage,clean,tries,ts', wallet: 'key,amount,ts', express: 'scope,tier,even,final,par,splits,board,runs,last', rooms: 'place,name,look,things,ts', exams: 'id,level,ts,seconds,result' };

export function createJoin({ db, sql, tx, Fail, version, exported, moves, course, name, original, accounts, controls, lessonsOf, sync, stamps, loading, rooms, left = () => {}, remote = () => null }) {
  db.exec("CREATE TABLE IF NOT EXISTS joins(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, id TEXT NOT NULL, ts INTEGER NOT NULL, how TEXT NOT NULL, before TEXT, PRIMARY KEY(user, id)) WITHOUT ROWID");
  const tries = new Map();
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
  const fresh = id => sql('SELECT * FROM users WHERE id=?').get(id), mineOf = u => sum(rowsOf(u.id), lessonsOf(u));
  const trim = u => { for (const old of kept(u).slice(KEEP)) sql('UPDATE joins SET before=NULL WHERE user=? AND id=?').run(u, old.id); };
  // how: "combine" adds got to what's here. Anything else puts it in place of what's here.
  function swapIn(user, got, id, how, lessons, token) {
    const swap = how !== 'combine', was = rowsOf(user.id), any = some(was), from = swap ? nothing() : was, rows = combine(from, got, { moves: moves() }), set = JSON.parse(user.settings);
    sql('INSERT INTO joins VALUES(?,?,?,?,?)').run(user.id, id, Date.now(), how, any ? JSON.stringify(exported(user)) : null); trim(user.id);
    sync().bulk(user.id, () => { if (swap) for (const n of Object.keys(COLUMNS)) sql(`DELETE FROM ${n} WHERE user=?`).run(user.id); save(user.id, rows, from); stamps.take(user.id, got.stamps, { moves: moves(), why: DAMAGED }); loading.setMarks(user.id, rows.brought); rooms.grant(user.id); rooms.check(user.id); }); let next = settle(set, got.settings, rowsOf(user.id).wallet, swap); if (lessons === 'original' && original()) next.lessons = 'original'; else if (lessons === 'server') delete next.lessons; next = controls.keep(user, token, set, next); // what's locked keeps the value it had
    sql('UPDATE users SET settings=? WHERE id=?').run(JSON.stringify(next), user.id); if (swap && any) sync().renew(user.id, 'replaced'); if (swap) left(user.id);
  }
  return {
    forget: u => tries.delete(u.id), mineOf, kept,
    // The desktop app's own backups, made and put back by server/desk.js.
    keepCopy(u, id, how) { sql('INSERT INTO joins VALUES(?,?,?,?,?)').run(u, id, Date.now(), how, JSON.stringify(exported(fresh(u)))); trim(u); },
    putBack(user, of, id, token) { const old = sql('SELECT before FROM joins WHERE user=? AND id=?').get(user.id, of)?.before; if (!old) throw new Fail(404, 'That backup is gone.'); const got = readBackup(old, m => new Fail(400, m)); return tx(() => swapIn(fresh(user.id), got, id, 'undo', undefined, token)); },
    status: () => ({ join: JOIN, ...(name() && { name: name() }) }),
    routes: {
      'GET /api/join': ({ user }) => ({ join: JOIN, name: name(), version, sync: 1, copy: sync().copyOf(user), mine: mineOf(user), course: { ...course(), original: original() }, kept: kept(user.id), ...(remote()?.on && { remote: 1, devices: remote().ofPerson(user.id) }) }),
      // Lets this device connect from away too, or stops that. Starting only works at home, because there it's sure where the request comes from. Stopping works from anywhere.
      'POST /api/join/device': async ({ user, body, req, token }) => {
        controls.need(user, token, 'server'); if (body.leave === true) { await remote()?.remove(body.id, user.id); return { ok: true }; }
        if (!remote()?.on) throw new Fail(409, 'The server\'s owner hasn\'t turned this on.'); if (req.device || !fromHome(req)) throw new Fail(403, 'Do this while you\'re on your home network.'); return { server: await remote().allow(user, String(body.id || ''), body.name) };
      },
      // how: "combine" keeps the best of both. "replace" puts the app's progress in place of what's here, and "undo" puts one of this server's own backups back. Everything happens in one go, or nothing does.
      'POST /api/join': async ({ user, body, req, token }) => {
        const { id, how } = body; if (!/^[\w-]{8,64}$/.test(id || '') || !['combine', 'replace', 'undo'].includes(how) || typeof (how === 'undo' ? body.of : body.file) !== 'string') throw new Fail(400, DAMAGED);
        const done = () => { const u = fresh(user.id); return { ok: true, copy: sync().copyOf(u), mine: mineOf(u) }; }, again = () => !!sql('SELECT 1 FROM joins WHERE user=? AND id=?').get(user.id, id); if (again()) return { ...done(), again: true }; // sent twice, because the first answer got lost
        if (how !== 'combine') controls.need(user, token, 'restore'); busy(user.id); const swap = how !== 'combine', old = how === 'undo' && sql('SELECT before FROM joins WHERE user=? AND id=?').get(user.id, body.of)?.before; if (how === 'undo' && !old) throw new Fail(404, 'That backup is gone.');
        const got = readBackup(old || body.file, (_, code) => new Fail(400, WHY[code] || DAMAGED)); if (swap && some(rowsOf(user.id))) { if (!body.key) throw new Fail(403, 'Enter your password to replace your progress on the server.'); await accounts.confirm(user, body.key, req); }
        return tx(() => {
          if (again()) return { ...done(), again: true }; const now = fresh(user.id);
          // copy: the one they were looking at when they chose. If it was reset or replaced since, they have to look again, or what was erased would come back.
          if (body.copy !== undefined && body.copy !== sync().copyOf(now)) throw Object.assign(new Fail(409, 'Your progress on the server has just changed, so nothing was copied. Look at both again, then choose.'), { more: { changed: true } });
          swapIn(now, got, id, how, body.lessons, token); return done();
        });
      },
      // What was here before. They can save it.
      'GET /api/join/kept': ({ user, url, res }) => {
        const r = sql('SELECT before FROM joins WHERE user=? AND id=?').get(user.id, url.searchParams.get('id') || ''); if (!r?.before) throw new Fail(404, 'That backup is gone.');
        res.setHeader('Content-Disposition', 'attachment; filename="kakueki-before-joining.json"'); return JSON.parse(r.before);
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
