// Resetting someone's progress and deleting their account: what belongs to a person, who may erase it, and making sure it's really gone.
// server/ERASING.md describes every route and table exactly, and the Rust server follows the same page.
import { randomBytes } from 'node:crypto';
import { SHOP } from '../client/shop.js';

export const MODES = ['self', 'ask', 'off'], WHAT = ['reset', 'delete'], CONF = { reset: 'resetProgress', delete: 'deleteAccount' };
export const newEra = () => randomBytes(8).toString('hex');
// Saving anything from before a reset could bring back what was erased, so everything that's sent is checked, apart from these. Joining and syncing check it in their own way, by copy. A route added later is checked too, unless it's put here.
const FREE = new Set(['signup', 'salt', 'login', 'recover', 'logout', 'password', 'recovery-code', 'settings', 'report', 'carry', 'join', 'join/device', 'sync', 'erase', 'erase/withdraw', 'stamps/picture']);
export const saves = key => key.startsWith('POST /api/') && !/^POST \/api\/(admin|controls|sync)\//.test(key) && !FREE.has(key.slice(10));
// A reset empties every table with a "user" column except these, so a table added later is never forgotten. Parental controls stay, or a reset would be a way around them. A test makes sure each one is written down.
const KEPT = new Set(['sessions', 'reports', 'erasures', 'joins', 'controls']);
// What's learned, not chosen: where a placement quiz or the map left off.
const PLACES = ['start', 'line'];
const DID = { reset: 'reset their progress', delete: 'deleted their account' };

export function createErase({ db, sql, tx, Fail, accounts, controls, isOwner, conf = () => ({}), backups = () => [], daily = () => false, desktop = process.env.KAKUEKI_DESKTOP === '1', renew, forgotten = () => {}, unlinked = () => {}, dropBackups = () => {}, signOut = () => {} }) {
  db.exec("CREATE TABLE IF NOT EXISTS erasures(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, what TEXT NOT NULL, ts INTEGER NOT NULL, status TEXT NOT NULL, PRIMARY KEY(user, what)) WITHOUT ROWID");
  const tables = () => db.prepare("SELECT m.name FROM sqlite_schema m WHERE m.type='table' AND EXISTS(SELECT 1 FROM pragma_table_info(m.name) c WHERE c.name='user') ORDER BY m.name").all().map(t => t.name);
  const there = t => !!db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(t);
  // A picture on a stamp is kept once, whoever has it. The ones only this person's stamps used go along with them. Gives back what to do once their stamps are gone.
  function pictures(id) {
    if (!there('stamps') || !there('stamp_pictures')) return () => {};
    const theirs = db.prepare('SELECT p.id FROM stamp_pictures p WHERE EXISTS(SELECT 1 FROM stamps s WHERE s.user=? AND instr(s.stamp, p.id))').all(id);
    return () => { for (const p of theirs) db.prepare('DELETE FROM stamp_pictures WHERE id=?1 AND NOT EXISTS(SELECT 1 FROM stamps WHERE instr(stamp, ?1)) AND NOT EXISTS(SELECT 1 FROM stamp_designs WHERE instr(stamp, ?1))').run(p.id); };
  }
  const MADE = ['stamp_designs', 'stamp_pictures']; // what the owner made for everyone. It only goes when they erase a whole desktop app.
  const alone = () => sql('SELECT count(*) n FROM users').get().n === 1, modeOf = what => { const m = conf()[CONF[what]]; return MODES.includes(m) ? m : 'self'; };
  // The owner decides for everyone else, so nothing holds them back from their own reset. Without them nobody could look after the server.
  // In the desktop app, someone who is the only person there may erase it all, and the app goes back to its first page.
  const mode = (user, what) => (!isOwner(user) ? modeOf(what) : what === 'reset' ? 'self' : desktop && alone() ? 'self' : 'owner');
  const request = (user, what) => { const r = sql('SELECT ts, status FROM erasures WHERE user=? AND what=?').get(user.id, what); return r ? { ts: r.ts, status: r.status } : null; };
  // Exactly what would go, in numbers.
  function has(id) {
    const n = (s, ...a) => sql(s).get(id, ...a).n || 0;
    return { words: n("SELECT count(*) n FROM cards WHERE user=? AND skill='recognise'"), answers: n('SELECT count(*) n FROM reviews WHERE user=?'), days: n("SELECT count(*) n FROM wallet WHERE user=? AND key LIKE 'tap:%'"), stories: n('SELECT count(*) n FROM journeys WHERE user=?') + n('SELECT count(DISTINCT id) n FROM scenes WHERE user=?'), writing: n('SELECT count(*) n FROM writing WHERE user=?'), tests: n('SELECT count(*) n FROM exams WHERE user=?'), races: there('express') ? n('SELECT count(*) n FROM express WHERE user=?') : 0, reports: n('SELECT count(*) n FROM reports WHERE user=?') };
  }
  // Backups are the owner's. Nothing is taken out of them, so people are told which there are.
  const copies = () => { const names = backups().map(b => b.name); return { daily: names.some(n => n.startsWith('auto-')), days: daily() ? 7 : null, other: names.some(n => !n.startsWith('auto-')) }; };

  // Deleted rows stay in the file until something else needs the space. Writing the file afresh takes them out, and emptying the log beside it takes out the rest. It's about as much work as the daily backup.
  function scrub() { try { db.exec('VACUUM'); db.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get(); } catch (e) { console.error('Erased data is gone from Kakueki, but the space it used couldn\'t be cleared yet: ' + e.message); } }
  function reset(user) {
    tx(() => {
      const after = pictures(user.id); for (const t of tables()) if (!KEPT.has(t)) db.prepare(`DELETE FROM "${t}" WHERE user=?`).run(user.id); after();
      if (there('changes')) sql('DELETE FROM changes WHERE user=?').run(user.id); // emptying the others made notes of what was in them. Saving the settings below makes the first new one
      sql('UPDATE joins SET before=NULL WHERE user=?').run(user.id); // the ids stay, so a late retry can't copy anything in again
      sql("DELETE FROM erasures WHERE user=? AND what='reset'").run(user.id);
      const set = JSON.parse(sql('SELECT settings FROM users WHERE id=?').get(user.id).settings); for (const k of PLACES) delete set[k]; for (const k of ['hat', 'design']) if (set[k] && !SHOP.some(x => x.type === k && x.id === set[k] && x.price === 0)) delete set[k];
      sql('UPDATE users SET settings=? WHERE id=?').run(JSON.stringify(set), user.id); renew(user.id, 'reset');
    });
    unlinked(user); scrub(); return { era: sql('SELECT era FROM users WHERE id=?').get(user.id).era };
  }
  // Nobody else has anything here, so their copies on this computer go too.
  const wipes = user => desktop && isOwner(user) && alone();
  function remove(user) { const all = wipes(user); tx(() => { const after = pictures(user.id); for (const t of tables()) db.prepare(`DELETE FROM "${t}" WHERE user=?`).run(user.id); sql('DELETE FROM users WHERE id=?').run(user.id); after(); if (all) for (const t of MADE) if (there(t)) db.exec(`DELETE FROM ${t}`); }); forgotten(user); if (all) dropBackups(); scrub(); return { gone: true }; }
  const run = { reset, delete: remove };

  return {
    tables, reset, remove, has, scrub, pictures,
    // Progress made before a reset is refused, whatever its date says. An app that doesn't send an era at all is fine until the first reset.
    check(user, body) { const now = sql('SELECT era, era_at FROM users WHERE id=?').get(user.id); if (body.era === undefined ? now.era_at !== null : body.era !== (now.era || '')) throw Object.assign(new Fail(409, 'Your progress was reset or put back to an earlier point, so what this page was saving is out of date. Reload Kakueki to carry on.'), { more: { reset: true } }); },
    waiting: () => sql("SELECT e.user, u.name, e.what, e.ts FROM erasures e JOIN users u ON u.id=e.user WHERE e.status='waiting' ORDER BY e.ts").all().map(r => ({ ...r, has: has(r.user) })),
    count: () => sql("SELECT count(*) n FROM erasures WHERE status='waiting'").get().n,
    modes: () => Object.fromEntries(WHAT.map(w => [CONF[w], modeOf(w)])),
    decide({ user, what, ts, do: yes }) {
      if (!WHAT.includes(what) || !['approve', 'decline'].includes(yes)) throw new Fail(400, 'Something was missing from that. Reload the page, then try again.');
      const r = sql("SELECT 1 FROM erasures WHERE user=? AND what=? AND ts=? AND status='waiting'").get(+user || 0, what, +ts || 0), u = r && sql('SELECT * FROM users WHERE id=?').get(+user); if (!u) throw new Fail(404, 'That request is gone. They may have withdrawn it. Nothing was erased.');
      if (yes === 'decline') { sql("UPDATE erasures SET status='declined' WHERE user=? AND what=?").run(u.id, what); console.log(`The owner declined a request to ${what === 'reset' ? 'reset progress' : 'delete an account'}.`); return { ok: true }; }
      if (mode(u, what) === 'owner') throw new Fail(400, 'The owner\'s account can\'t be deleted here.'); run[what](u); console.log(`The owner approved a request to ${what === 'reset' ? 'reset progress' : 'delete an account'}. It's done.`); return { ok: true };
    },
    routes: {
      'GET /api/erase': ({ user }) => ({ reset: { mode: mode(user, 'reset'), request: request(user, 'reset') }, delete: { mode: mode(user, 'delete'), request: request(user, 'delete') }, has: { ...has(user.id), ...(wipes(user) && there('stamp_designs') && { designs: db.prepare('SELECT count(*) n FROM stamp_designs').get().n }) }, backups: copies(), wipes: wipes(user) }),
      // mode: what the page said would happen. If the owner has changed it since, nothing happens, and the page says so.
      'POST /api/erase': async ({ user, body, req, res, token }) => {
        const { what } = body; if (!WHAT.includes(what)) throw new Fail(400, 'Something was missing from that. Reload the page, then try again.'); accounts.need(body, 'key');
        const allowed = () => {
          controls?.need(user, token, what); // a grown-up's PIN as well, where there are parental controls
          const m = mode(user, what), no = (status, text) => Object.assign(new Fail(status, text), { more: { changed: true } });
          if (m === 'owner') throw no(403, 'You look after this server, so your account can\'t be deleted on its own. Nothing was erased.'); if (m === 'off') throw no(403, 'The owner of this server has turned this off. Nothing was erased.');
          if (body.mode !== m) throw no(409, 'The owner of this server has just changed how this works. Nothing was erased. Look again before you carry on.'); return m;
        };
        allowed(); await accounts.confirm(user, body.key, req, true); const m = allowed(); // the password takes a moment to check, and the owner may have changed something meanwhile
        if (!sql('SELECT 1 FROM users WHERE id=?').get(user.id)) throw new Fail(401, 'Please sign in first.');
        if (m === 'ask') { const ts = Date.now(); sql("INSERT INTO erasures VALUES(?,?,?,'waiting') ON CONFLICT DO UPDATE SET ts=excluded.ts, status='waiting' WHERE status<>'waiting'").run(user.id, what, ts); console.log(`Someone asked to ${what === 'reset' ? 'reset their progress' : 'delete their account'}. The request is on the People page.`); return { waiting: request(user, what) }; }
        const r = run[what](user); console.log(`Someone ${DID[what]}.`); if (what === 'delete') signOut(res); return { done: true, ...r };
      },
      'POST /api/erase/withdraw': ({ user, body }) => { if (!WHAT.includes(body.what)) throw new Fail(400, 'Something was missing from that. Reload the page, then try again.'); if (sql('DELETE FROM erasures WHERE user=? AND what=?').run(user.id, body.what).changes) console.log('Someone took back a request to erase something.'); return { ok: true }; },
    },
  };
}
