// Everyone’s stamps: working out who has earned what, and the stamps the owner makes. docs/STAMPS.md has the whole story, with every table and route.
import { randomBytes } from 'node:crypto';
import { catalogue } from '../client/stamp-list.js';
import { earned, stopKey } from '../client/stamp-rules.js';
import { checkStamp, isOwnId, pictureId } from '../client/stamp-format.js';
import { combineStamps, copyOf, readStamps, renamed } from '../client/stamp-sync.js';
import { redraw } from './picture.js';
import { markOf } from './carried.js';

const MOST_DESIGNS = 300, LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789', code = n => Array.from(randomBytes(n * 2)).filter(b => b < 252).slice(0, n).map(b => LETTERS[b % 36]).join('').padEnd(n, 'x');
export const TABLES = `
  CREATE TABLE IF NOT EXISTS stamps(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, id TEXT NOT NULL, ts INTEGER NOT NULL, stamp TEXT, PRIMARY KEY(user, id)) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS stamp_designs(id TEXT PRIMARY KEY, stamp TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS stamp_pictures(id TEXT PRIMARY KEY, png BLOB NOT NULL, ts INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS reviews_item ON reviews(user, item, ts);`;

// content(): the course. name(): what the owner calls this server, or nothing.
export function createStamps({ sql, tx, Fail, content, name = () => '', marks = () => [] }) {
  const list = () => catalogue(content()), known = () => { const l = list(); if (memo.list !== l) { memo.list = l; memo.map = new Map(l.map(s => [s.id, s])); } return memo.map; }, memo = {};
  const number = () => { const had = sql("SELECT value FROM secrets WHERE name='stamp-server'").get()?.value; if (had) return had; const id = code(8); sql("INSERT OR IGNORE INTO secrets VALUES('stamp-server',?)").run(id); return number(); };
  const title = () => String(name() || '').trim().slice(0, 40) || 'This server';
  const designs = () => sql('SELECT * FROM stamp_designs ORDER BY created, id').all().map(d => ({ ...d, stamp: { ...JSON.parse(d.stamp), server: title() } })), plain = fn => { try { return fn(); } catch (e) { if (e.status) throw e; throw new Fail(400, e.message); } };
  const rowsOf = u => sql('SELECT id, ts, stamp FROM stamps WHERE user=?').all(u), add = (u, r) => sql('INSERT INTO stamps VALUES(?,?,?,?) ON CONFLICT DO UPDATE SET ts=min(ts, excluded.ts)').run(u, r.id, r.ts, r.stamp ? JSON.stringify(r.stamp) : null);
  const keepPicture = ({ id, png }) => sql('INSERT OR IGNORE INTO stamp_pictures VALUES(?,?,?)').run(id, png, Date.now());
  // Pictures nobody uses go after a day, so one that was sent but not saved yet is still there when it’s needed.
  const tidy = () => sql('DELETE FROM stamp_pictures WHERE ts<? AND NOT EXISTS(SELECT 1 FROM stamp_designs d WHERE instr(d.stamp, stamp_pictures.id)) AND NOT EXISTS(SELECT 1 FROM stamps s WHERE s.stamp IS NOT NULL AND instr(s.stamp, stamp_pictures.id))').run(Date.now() - 86400000);

  // What came from a progress file earns nothing until it's done here. server/PROGRESS-FILE.md has the marks.
  const facts = (u, from = new Set(marks(u)), own = (n, rows) => rows.filter(r => !from.has(markOf[n](r)))) => ({
    scenes: () => own('scenes', sql('SELECT id, ending, last FROM scenes WHERE user=?').all(u)), journeys: () => own('journeys', sql('SELECT id, last FROM journeys WHERE user=?').all(u)), days: () => sql("SELECT substr(key,5) d FROM wallet WHERE user=? AND key LIKE 'tap:%'").all(u).map(r => r.d), writing: () => own('writing', sql('SELECT item, stage, ts FROM writing WHERE user=?').all(u)),
    exams: () => sql("SELECT level, ts, json_extract(result,'$.estimate.pass') pass, json_extract(result,'$.graded.stamp') stamp, json_type(result,'$.graded') graded FROM exams WHERE user=?").all(u).map(r => ({ level: r.level, ts: r.ts, result: { estimate: { pass: r.pass === 1 }, ...(r.graded === 'object' && { graded: { stamp: r.stamp } }) } })),
    met: () => new Map(sql('SELECT item, min(ts) ts FROM reviews WHERE user=? GROUP BY item').all(u).map(r => [r.item, r.ts])),
  });
  // Looks for anything newly earned and keeps it for good. Gives back only what’s new.
  function settle(u) {
    const have = new Map(sql('SELECT id, ts FROM stamps WHERE user=?').all(u).map(r => [r.id, r.ts])), made = designs().map(d => d.stamp), own = new Map(made.map(s => [s.id, s])), fresh = earned([...list(), ...made], facts(u), have, content());
    if (!fresh.length) return []; tx(() => { for (const r of fresh) add(u, { ...r, stamp: copyOf(own.get(r.id) || known().get(r.id)) }); }); return fresh.map(r => (own.has(r.id) ? { ...r, stamp: own.get(r.id) } : r));
  }
  // stamps: what this person has. ownStamps: everything the page can’t know by itself, which is this server’s stamps, other servers' and any the course has dropped.
  function show(u) {
    const made = new Map(designs().map(d => [d.id, d.stamp])), rows = rowsOf(u), have = new Set(rows.map(r => r.id)), out = new Map();
    for (const s of made.values()) if (!s.secret || have.has(s.id)) out.set(s.id, s); for (const r of rows) if (!known().has(r.id) && !out.has(r.id) && r.stamp) out.set(r.id, JSON.parse(r.stamp));
    return { stamps: Object.fromEntries(rows.map(r => [r.id, r.ts])), ownStamps: { server: number(), name: title(), list: [...out.values()], secret: [...made.values()].filter(s => s.secret && !have.has(s.id)).length } };
  }
  const picture = id => { const p = pictureId(id || '') && sql('SELECT png FROM stamp_pictures WHERE id=?').get(id); if (!p) throw new Fail(404, 'That picture is gone.'); return { id, png: Buffer.from(p.png).toString('base64') }; };
  const pictures = stamps => { const out = {}; for (const s of stamps) { const id = s?.design?.picture?.id; if (id && !out[id]) try { out[id] = picture(id).png; } catch {} } return out; };
  const carry = u => { const made = new Map(designs().map(d => [d.id, d.stamp])), stamps = rowsOf(u).map(({ id, ts, stamp }) => ({ id, ts, ...(!known().has(id) && (made.get(id) || stamp) && { stamp: made.get(id) || JSON.parse(stamp) }) })); return { stamps, stampPictures: pictures(stamps.map(r => r.stamp)) }; };
  // file: what someone exported, or took along when they joined. moves: this course's renames. Both books are put together, so nothing they have here can go missing.
  function take(u, file, { moves = new Map(), why = 'The stamps in this file are damaged, so nothing has changed. Try another copy of it.' } = {}) {
    const got = readStamps(file, { known: known(), server: number(), redraw, fail: () => new Fail(400, why) }), mine = rowsOf(u).map(r => ({ id: r.id, ts: r.ts })), had = new Map(mine.map(r => [r.id, r.ts]));
    for (const [id, png] of got.pictures) keepPicture({ id, png }); for (const r of combineStamps(mine, renamed(got.stamps, moves))) if (had.get(r.id) !== r.ts) add(u, { ...r, stamp: r.stamp || (known().has(r.id) ? copyOf(known().get(r.id)) : null) });
  }

  const place = e => { const c = content(), ok = e.when === 'stop' ? c.stations.some(s => stopKey(s) === e.id) : e.when === 'story' ? c.journeys.some(j => j.id === e.id) : e.when === 'scene' ? list().some(s => s.earn.when === 'scene' && s.earn.id === e.id && (e.ending === undefined || s.earn.ending === e.ending)) || c.spoken?.briefs?.some(b => b.id === e.id) || c.spoken?.news?.some(n => n.id === e.id) : true; if (!ok) throw new Fail(400, 'The lesson or story that earns this stamp isn’t on this server any more. Choose another.'); };
  function save(stamp, id = null) {
    const now = Date.now(), old = id && sql('SELECT created FROM stamp_designs WHERE id=?').get(id); if (id && !old) throw new Fail(404, 'That stamp is gone.'); if (!old && sql('SELECT count(*) n FROM stamp_designs').get().n >= MOST_DESIGNS) throw new Fail(400, `A server can have up to ${MOST_DESIGNS} stamps of its own.`);
    const s = plain(() => checkStamp({ ...stamp, id: id || `own:${number()}:${code(6)}`, server: undefined })); place(s.earn); if (s.design.picture) picture(s.design.picture.id);
    sql('INSERT INTO stamp_designs VALUES(?,?,?,?) ON CONFLICT DO UPDATE SET stamp=excluded.stamp, updated=excluded.updated').run(s.id, JSON.stringify(s), old?.created ?? now, now); tidy(); return s;
  }
  const one = id => { const d = designs().find(x => x.id === id); if (!d) throw new Fail(404, 'That stamp is gone.'); return d.stamp; };
  const lessonAt = stop => (typeof stop === 'string' && content().stations.find(s => s.id === stop)?.own) || null; // an owner's lesson has six letters that stay the same, wherever its stop is
  const open = {
    'GET /api/admin/stamps': () => {
      const has = new Map(); for (const r of sql("SELECT id, user FROM stamps WHERE id LIKE 'own:%'").all()) { if (!has.has(r.id)) has.set(r.id, []); has.get(r.id).push(r.user); }
      return { server: number(), name: title(), most: MOST_DESIGNS, designs: designs().map(d => ({ stamp: d.stamp, created: d.created, updated: d.updated, has: has.get(d.id) || [] })), people: sql('SELECT id, name FROM users ORDER BY name').all() };
    },
    // The stamps that belong to one of the owner’s lessons, to travel with it. lesson: its six letters.
    'GET /api/admin/stamps/pack': ({ url }) => { const l = url.searchParams.get('lesson') || lessonAt(url.searchParams.get('stop')) || ''; if (!/^[a-z0-9]{6}$/.test(l)) throw new Fail(400, 'Which lesson?'); const stamps = designs().map(d => d.stamp).filter(s => s.earn.id === 'own:' + l || s.earn.id?.startsWith('own-' + l)).map(({ id, server, ...s }) => s); return { lesson: l, stamps, pictures: pictures(stamps) }; },
  };
  const locked = {
    'POST /api/admin/stamp': ({ body }) => {
      if (body.do === 'save') return { stamp: save(body.stamp && typeof body.stamp === 'object' ? body.stamp : {}, body.id || null) }; const s = one(body.id);
      if (body.do === 'remove') return tx(() => { sql('UPDATE stamps SET stamp=? WHERE id=?').run(JSON.stringify(s), s.id); sql('DELETE FROM stamp_designs WHERE id=?').run(s.id); tidy(); return { ok: true }; }); // whoever has it keeps it
      if (body.do !== 'give') throw new Fail(400, 'Nothing to do.'); const ids = Array.isArray(body.users) ? body.users.slice(0, 1000).filter(Number.isInteger) : []; if (!ids.length) throw new Fail(400, 'Choose someone to give it to.');
      return tx(() => { let n = 0; for (const u of new Set(ids)) if (sql('SELECT 1 FROM users WHERE id=?').get(u) && !sql('SELECT 1 FROM stamps WHERE user=? AND id=?').get(u, s.id)) { add(u, { id: s.id, ts: Date.now(), stamp: s }); n++; } return { given: n }; });
    },
    'POST /api/admin/stamp-picture': ({ body }) => { const p = redraw(body.png); keepPicture(p); return { id: p.id, png: p.png.toString('base64') }; },
    // A lesson that came from another server brings its stamps. They’re made anew here, so they belong to this server.
    'POST /api/admin/stamps/unpack': ({ body }) => {
      const p = body.pack || body, to = (body.pack && body.lesson) || lessonAt(body.stop); if (typeof p !== 'object' || !/^[a-z0-9]{6}$/.test(to || '') || !Array.isArray(p.stamps) || p.stamps.length > 50) throw new Fail(400, 'The stamps with this lesson are damaged.');
      return tx(() => ({ made: p.stamps.map(s => { if (!s || typeof s !== 'object' || typeof s.earn?.id !== 'string') throw new Fail(400, 'The stamps with this lesson are damaged.'); s = structuredClone(s); s.earn.id = s.earn.id.replace(/^own([:-])[a-z0-9]{6}/, `own$1${to}`); const pic = s.design?.picture; if (pic) { const got = redraw(p.pictures?.[pic.id]); keepPicture(got); pic.id = got.id; } return save(s).id; }) }));
    },
  };
  // For the desktop app, which fetches pictures from the server it's connected to.
  const addPicture = (id, png) => { if (!pictureId(id || '')) throw new Fail(400, 'That isn’t a picture.'); keepPicture({ id, png: redraw(png).png }); }, hasPicture = id => !!sql('SELECT 1 FROM stamp_pictures WHERE id=?').get(id);
  return { settle, show, picture, addPicture, hasPicture, carry, take, open, locked };
}
export const carryStamps = (db, moves) => { // ids that were renamed in the course, for stories and everything that’s played
  for (const [a, b] of moves) if (b !== '-' && /^[js]:/.test(a)) for (const { id } of db.prepare("SELECT DISTINCT id FROM stamps WHERE id=?1 OR substr(id,1,length(?1)+1)=?1||':'").all(a)) { const to = b + id.slice(a.length); db.prepare('UPDATE OR IGNORE stamps SET id=? WHERE id=?').run(to, id); db.prepare('DELETE FROM stamps WHERE id=?').run(id); }
};
