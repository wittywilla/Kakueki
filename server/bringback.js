// One person's account or progress, brought back from a backup. Nobody else's is touched, and nothing restarts.
import { DatabaseSync } from 'node:sqlite';
import { newEra } from './erase.js';

// Never taken from a backup: who's signed in, and reports, which are the owner's to keep or delete.
// For someone who's still here, what was agreed since stays as it is: parental controls, what they've already moved in from the full app, and requests to erase something.
// What changed, for syncing, is noted by the database itself as rows come and go. The desktop app's link to a server, and its list for it, belong to this computer.
const SKIP = new Set(['sessions', 'reports', 'erasures', 'changes', 'outbox', 'following']), STAY = new Set(['controls', 'joins', 'synced']), id = n => `"${n.replace(/"/g, '""')}"`;
export function createBringBack({ db, tx, Fail, apart = () => {} }) {
  const cols = (d, t) => d.prepare(`PRAGMA table_info(${id(t)})`).all();
  // Every table with a "user" column belongs to people, so a table added later comes along by itself.
  const tables = d => d.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(t => t.name).filter(t => !SKIP.has(t) && cols(d, t).some(c => c.name === 'user'));
  function open(path) {
    let d; try { d = new DatabaseSync(path, { readOnly: true }); if (d.prepare('PRAGMA integrity_check').get().integrity_check === 'ok' && d.prepare('SELECT count(*) n FROM users').get().n) return d; } catch {}
    try { d?.close(); } catch {} throw new Fail(400, 'That backup is damaged, so nothing was changed.');
  }
  // An id can be used again after someone leaves, so it's only the same person if their account was made at the same moment too.
  const here = u => db.prepare('SELECT * FROM users WHERE id=? AND created=?').get(u.id, u.created);
  // A name can't be longer than 40, or its owner couldn't sign in.
  const free = name => { const taken = n => db.prepare('SELECT 1 FROM users WHERE name=?').get(n); let n = name, i = 2; while (taken(n)) { const end = ` ${i++}`; n = name.slice(0, 40 - end.length).replace(/[\ud800-\udbff]$/, '').trimEnd() + end; } return n; };
  return {
    // name: what they'd be called here. It only differs from "was" if they've changed it, or somebody else has taken it since.
    people(path) {
      const d = open(path); try { return d.prepare('SELECT id, name, created, (SELECT max(ts) FROM reviews WHERE user=u.id) last FROM users u ORDER BY u.name COLLATE NOCASE').all().map(u => { const now = here(u); return { id: u.id, was: u.name, name: now ? now.name : free(u.name), last: u.last, here: !!now }; }); } finally { d.close(); }
    },
    bring(path, who, save) {
      const d = open(path);
      try {
        const u = d.prepare('SELECT * FROM users WHERE id=?').get(+who || 0); if (!u) throw new Fail(404, 'They aren\'t in that backup.'); save();
        return tx(() => {
          const fresh = [newEra(), Date.now()]; // like a reset, so a device that hasn't heard can't add back what was undone
          const now = here(u); let me = now?.id, name = now?.name; const put = (t, rows, skip = []) => {
            const mine = cols(db, t).map(c => c.name).filter(c => !skip.includes(c)); let q, keys;
            for (const r of rows) { if (!q) { keys = mine.filter(c => c in r); q = db.prepare(`INSERT INTO ${id(t)}(${keys.map(id)}) VALUES(${keys.map(() => '?')})`); } const x = q.run(...keys.map(k => r[k])); if (t === 'users') return Number(x.lastInsertRowid); }
          };
          if (now) { db.prepare("UPDATE users SET settings=?, era=?, era_at=?, era_why='replaced' WHERE id=?").run(u.settings, ...fresh, me); for (const t of tables(db)) if (!STAY.has(t)) db.prepare(`DELETE FROM ${id(t)} WHERE user=?`).run(me); }
          else {
            // The owner is whoever has the lowest id, so nobody may come back below them.
            name = free(u.name); const own = db.prepare('SELECT min(id) n FROM users').get().n, same = u.id > own && !db.prepare('SELECT 1 FROM users WHERE id=?').get(u.id);
            me = put('users', [{ ...u, name, reset: null, reset_until: null, era: fresh[0], era_at: fresh[1], era_why: 'replaced' }], same ? [] : ['id']);
          }
          const old = new Set(tables(d));
          for (const t of tables(db)) if (old.has(t) && !(now && STAY.has(t))) {
            const c = cols(db, t), key = c.filter(x => x.pk), own = key.length === 1 && key[0].type === 'INTEGER' && key[0].name !== 'user' ? [key[0].name] : []; // a row number of its own is given out afresh
            put(t, d.prepare(`SELECT * FROM ${id(t)} WHERE user=?`).all(u.id).map(r => ({ ...r, user: me })), own);
          }
          // Their devices still have what came after the backup. The new era tells them that the copy here was replaced, so they follow, or ask first if something is waiting.
          if (now) apart(me); return { id: me, name, back: !now }; // a desktop app that's connected to a server asks which copy to keep
        });
      } catch (e) { if (!e.status) console.error('Bringing someone back from a backup failed: ' + e.message); throw e.status ? e : new Fail(400, 'They couldn\'t be brought back from that backup, so nothing was changed. The log has the details.'); } finally { d.close(); }
    },
  };
}
