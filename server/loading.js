// Loading a progress file into an account, and taking it back. server/PROGRESS-FILE.md describes every route here exactly, and the Rust server follows the same page.
import { addProgress, KEEP, noteOf, readProgress, undoProgress } from './progress-file.js';

const HOUR = 3600000, TRIES = 60, COLUMNS = { cards: 'item,skill,s,d,last,due,reps,lapses,rating', writing: 'item,stage,clean,tries,ts', journeys: 'id,best,total,times,last', scenes: 'id,ending,times,last' }, KEYS = { cards: ['item', 'skill'], writing: ['item'], journeys: ['id'], scenes: ['id', 'ending'] };
// need: refuses when a parent has locked this. changed: the desktop app's copy no longer matches the server it's connected to.
export function createLoading({ sql, tx, Fail, moves, courseFor, need = () => {}, changed = () => {} }) {
  // brought: what came from a file and hasn't been done here yet, so it gives no points and no stamps. loads: what's needed to undo. Both tables are in db.js.
  const tries = new Map(), fail = m => new Fail(400, m), settingsOf = u => JSON.parse(sql('SELECT settings FROM users WHERE id=?').get(u).settings);
  const rowsOf = u => ({ ...Object.fromEntries(Object.entries(COLUMNS).map(([n, c]) => [n, sql(`SELECT ${c} FROM ${n} WHERE user=?`).all(u)])), settings: settingsOf(u) });
  const save = (u, { put, settings }) => { for (const [n, c] of Object.entries(COLUMNS)) for (const r of put[n]) sql(`INSERT OR REPLACE INTO ${n}(user,${c}) VALUES(?${',?'.repeat(c.split(',').length)})`).run(u, ...c.split(',').map(k => r[k])); sql('UPDATE users SET settings=? WHERE id=?').run(JSON.stringify(settings), u); };
  const marks = u => sql('SELECT mark FROM brought WHERE user=? ORDER BY mark').all(u).map(r => r.mark), newest = u => sql('SELECT note FROM loads WHERE user=? ORDER BY ts DESC, id DESC LIMIT 1').get(u);
  const last = u => { const r = newest(u); if (!r) return null; const { id, ts, from, new: fresh, better } = JSON.parse(r.note); return { id, ts, from, new: fresh, better }; };
  function busy(u) { const now = Date.now(), t = (tries.get(u) || []).filter(x => now - x < HOUR); if (t.length >= TRIES) throw new Fail(429, 'That\'s a lot of tries. Wait an hour, then try again. Nothing has changed.'); tries.set(u, [...t, now]); }
  const setMarks = (u, list) => { sql('DELETE FROM brought WHERE user=?').run(u); for (const m of list) sql('INSERT OR IGNORE INTO brought VALUES(?,?)').run(u, m); };
  return {
    marks, setMarks, done: (u, mark) => sql('DELETE FROM brought WHERE user=? AND mark=?').run(u, mark), stories: u => sql("SELECT count(*) n FROM brought b WHERE user=? AND mark LIKE 'j:%' AND EXISTS(SELECT 1 FROM journeys j WHERE j.user=b.user AND j.id=substr(b.mark,3))").get(u).n,
    routes: {
      'GET /api/load': ({ user }) => ({ last: last(user.id) }),
      // check: only say what would happen.
      'POST /api/load': ({ user, body, token }) => {
        if (!body.check) need(user, token);
        const { id } = body; if (!body.check && !/^[\w-]{8,64}$/.test(id || '')) throw fail('Something was missing from that. Nothing has changed.');
        if (!body.check && sql('SELECT 1 FROM loads WHERE user=? AND id=?').get(user.id, id)) return { ok: true, again: true, last: last(user.id) }; // sent twice, because the first answer got lost
        busy(user.id); const file = readProgress(body.file, fail), course = courseFor(user), plan = () => addProgress(rowsOf(user.id), file, course, { moves: moves() }); if (body.check) return plan().summary;
        return tx(() => {
          const add = plan(); if (!add.summary.changes) return { ok: true, summary: add.summary, last: last(user.id) }; const now = Date.now();
          save(user.id, { put: add.put, settings: { ...settingsOf(user.id), ...add.settings } }); sql('INSERT INTO loads VALUES(?,?,?,?)').run(user.id, id, now, JSON.stringify(noteOf(id, now, add, marks(user.id)))); for (const m of add.marks) sql('INSERT OR IGNORE INTO brought VALUES(?,?)').run(user.id, m);
          sql('DELETE FROM loads WHERE user=?1 AND id NOT IN (SELECT id FROM loads WHERE user=?1 ORDER BY ts DESC, id DESC LIMIT ?2)').run(user.id, KEEP); changed(user.id); return { ok: true, summary: add.summary, last: last(user.id) };
        });
      },
      'POST /api/load/undo': ({ user, body, token }) => tx(() => {
        need(user, token); const r = newest(user.id), note = r && JSON.parse(r.note); if (!note || note.id !== body.id) throw new Fail(404, 'There\'s nothing to undo here any more.');
        const back = undoProgress(rowsOf(user.id), note); for (const [n, rows] of Object.entries(back.drop)) for (const x of rows) sql(`DELETE FROM ${n} WHERE user=? AND ${KEYS[n].map(k => k + '=?').join(' AND ')}`).run(user.id, ...KEYS[n].map(k => x[k]));
        save(user.id, back); for (const m of back.marks) sql('DELETE FROM brought WHERE user=? AND mark=?').run(user.id, m); sql('DELETE FROM loads WHERE user=? AND id=?').run(user.id, note.id); changed(user.id); return { ok: true, stayed: back.stay, last: last(user.id) };
      }),
    },
  };
}
