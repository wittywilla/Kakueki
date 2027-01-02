// The desktop app's own half of syncing. It keeps what's done here on a list for the server it's connected to. server/follow.js has the rules, and this stores things in SQLite for it.
import { KINDS } from './carried.js';
import { TRACKED } from './sync.js';
import { EXAM, event, left, newId, out, replace, take, wanted } from './follow.js';
import { pack } from './content.js';

// inner: what sync.js already knows how to do with rows. keepCopy(user, id, how) backs up what's here. restore(user, id) puts a backup back.
export function createDesk({ db, sql, tx, Fail, inner, controls, scrub = () => {}, pictures = () => () => {}, mineOf, keptOf, keepCopy, putBack, stamps, exams }) {
  db.exec(`CREATE TABLE IF NOT EXISTS outbox(n INTEGER PRIMARY KEY, user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, event TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS following(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY(user, key)) WITHOUT ROWID;`);
  const get = (u, k) => { const r = sql('SELECT value FROM following WHERE user=? AND key=?').get(u, k); return r ? JSON.parse(r.value) : null; }, set = (u, k, v) => (v === null ? sql('DELETE FROM following WHERE user=? AND key=?').run(u, k) : sql('INSERT OR REPLACE INTO following VALUES(?,?,?)').run(u, k, JSON.stringify(v)));
  const where = tab => TRACKED[tab][0].split(',').map(c => c + '=?').join(' AND '), plain = v => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v);
  const device = (u, all) => ({ // all: clear() takes the stamps too
    get link() { return get(u, 'link'); }, setLink: l => set(u, 'link', l), counts() { const { stamps: _, ...n } = inner.counts(u); return n; }, setOwn: own => set(u, 'ownStamps', own), row: (tab, key) => inner.rowAt(u, tab, key), backup: (id, how) => keepCopy(u, id, how),
    events: () => sql('SELECT n, event FROM outbox WHERE user=? ORDER BY n').all(u).map(r => ({ ...JSON.parse(r.event), n: r.n })), setEvent: ({ n, ...e }) => sql('UPDATE outbox SET event=? WHERE n=?').run(JSON.stringify(e), n), dropEvent: e => sql('DELETE FROM outbox WHERE n=?').run(e.n),
    touched: list => [...new Map(list.flatMap(e => e.touched).map(t => [t.join('\n'), t])).values()],
    family: told => controls.hear(u, told),
    put(tab, r, guards = []) { if (tab === 'settings') return sql('UPDATE users SET settings=? WHERE id=?').run(JSON.stringify(controls.arrive(u, guards, JSON.parse(fresh(u).settings), r)), u); if (tab === 'exams') this.drop(tab, EXAM(r)); const c = TRACKED[tab][1].split(','); sql(`INSERT OR REPLACE INTO ${tab}(user,${c}) VALUES(?${',?'.repeat(c.length)})`).run(u, ...c.map(k => (k === 'v' ? JSON.stringify(r[k]) : plain(r[k])))); },
    drop: (tab, key) => sql(`DELETE FROM ${tab} WHERE user=? AND ${where(tab)}`).run(u, ...key.split('\n')), clear() { for (const t of Object.keys(TRACKED)) if (all || t !== 'stamps') sql(`DELETE FROM ${t} WHERE user=?`).run(u); },
  });
  const courses = new Map(); // the customized lessons of the server each person is connected to
  const served = u => { if (!courses.has(u)) { const s = get(u, 'link')?.using ? get(u, 'served') : null; courses.set(u, s && pack(JSON.parse(s.content), exams())); } return courses.get(u); };
  const some = u => Object.values(inner.counts(u)).some(Boolean), fresh = id => sql('SELECT * FROM users WHERE id=?').get(id), stay = l => { if (!l) throw new Fail(409, 'This app isn\'t connected to a server.'); return l; };
  // The stamp book, with the stamps the connected server's owner made.
  const book = u => { const all = stamps.show(u), own = get(u, 'link') && get(u, 'ownStamps'); if (!own) return all; const has = new Set(own.list.map(s => s.id)); return { ...all, ownStamps: { tag: own.tag, server: own.server, name: own.name, secret: own.secret + all.ownStamps.secret, list: [...own.list, ...all.ownStamps.list.filter(s => !has.has(s.id))] } }; };
  return {
    book, served, link: u => get(u, 'link'), forget: u => courses.delete(u),
    // Runs the ordinary route, and notes what it did in the same transaction.
    log(user, kind, body, fn, at, zone) {
      if (!KINDS.has(kind) || !get(user.id, 'link')) return fn();
      return tx(() => {
        const was = inner.seqNow(), race = kind === 'express/finish' && sql('SELECT scope, spec FROM express_runs WHERE user=? AND id=?').get(user.id, String(body.id)), done = fn();
        const touched = sql('SELECT tab, key FROM changes WHERE user=? AND seq>?').all(user.id, was).map(c => [c.tab, c.key]); if (!touched.length) return done; let what = body;
        if (kind === 'exam') { const [, key] = touched.find(t => t[0] === 'exams'), e = inner.rowAt(user.id, 'exams', key); at = e.ts; what = { level: e.level, ids: e.result.detail.map(d => d.id), answers: body.answers || {}, seconds: e.seconds, result: e.result }; }
        if (race?.spec && race.spec !== 'null') what = { ...body, run: { scope: race.scope, ...JSON.parse(race.spec) } };
        sql('INSERT INTO outbox(user, event) VALUES(?,?)').run(user.id, JSON.stringify(event(kind, what, touched, at, zone))); return done;
      });
    },
    // A file or a backup took the place of everything here, so they choose which copy to keep before anything syncs again.
    apart(u) { const l = get(u, 'link'); if (l) { sql('DELETE FROM outbox WHERE user=?').run(u); set(u, 'link', { ...l, state: 'apart', why: 'undone' }); } },
    line: { get: (u, key) => get(u, 'line:' + key), keep: (u, key, v) => set(u, 'line:' + key, v) },
    routes: {
      'GET /api/sync': ({ user }) => ({ link: get(user.id, 'link'), waiting: left(device(user.id)), rev: inner.seqNow(), era: user.era || '', mine: mineOf(user), kept: keptOf(user.id) }),
      'POST /api/sync/link': ({ user, body, token }) => tx(() => { const u = user.id; controls.link(user, token, get(u, 'link'), body.link); if (body.link === null) { sql('DELETE FROM outbox WHERE user=?').run(u); sql('DELETE FROM following WHERE user=?').run(u); courses.delete(u); return { link: null }; } set(u, 'link', { ...stay(get(u, 'link')), ...body.link }); return { link: get(u, 'link') }; }),
      'POST /api/sync/out': ({ user }) => (get(user.id, 'link') ? out(device(user.id)) : { body: null }),
      'POST /api/sync/in': ({ user, body }) => tx(() => (get(user.id, 'link') ? take(device(user.id), body.answer) : { left: 0 })),
      'POST /api/sync/take': ({ user, body, token }) => { const done = tx(() => {
        controls.link(user, token, get(user.id, 'link'), body.link); // following the same server is free
        if (body.rev !== undefined && body.rev !== inner.seqNow()) throw new Fail(409, 'Something was saved on this device meanwhile.'); const u = user.id, any = some(u); if (body.keep === 'wipe') sql('UPDATE joins SET before=NULL WHERE user=?').run(u);
        // A new server's book takes the place of this one: the server was given these stamps when the two were merged. After a reset, nothing stays.
        const swap = body.keep === 'wipe' || ((body.book || (body.link?.url && (body.link.url !== get(u, 'link')?.url || body.link.user !== get(u, 'link')?.user))) && body.pages.at(-1)?.counts?.stamps !== undefined);
        const unused = swap ? pictures(u) : () => {}, r = inner.bulk(u, () => replace(device(u, swap), { ...body, keep: any && !['skip', 'wipe'].includes(body.keep), id: body.id || newId() })); unused(); if (any && body.keep !== 'skip') inner.renew(u, body.keep === 'wipe' ? 'reset' : 'replaced'); return r; // phones that sync with this computer follow it
      }); if (body.keep === 'wipe') scrub(); return done; },
      'POST /api/sync/use': ({ user, body }) => tx(() => { const u = user.id; stay(get(u, 'link')); set(u, 'served', body.tag ? { content: body.content } : null); set(u, 'link', { ...get(u, 'link'), using: body.tag || '' }); courses.delete(u); return { ok: true }; }),
      // Pictures of stamps that this device hasn't fetched yet.
      'GET /api/sync/pictures': ({ user }) => ({ want: wanted(book(user.id).ownStamps.list, stamps.hasPicture) }),
      'POST /api/sync/picture': ({ body }) => { stamps.addPicture(body.id, body.png); return { ok: true }; },
      'POST /api/sync/undo': ({ user, body, token }) => { controls.need(user, token, 'restore'); putBack(fresh(user.id), body.id, newId(), token); return { ok: true }; },
    },
  };
}
