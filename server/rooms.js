// My Room on the server: what's been earned, and how everything is arranged. The rules are in client/room-rules.js, shared with the phone app.
// Nobody can give themselves anything here. A gift comes only from counting what's saved, and an arrangement keeps only what its owner owns.
import { markOf } from './carried.js';
import { SHOP } from '../client/shop.js';
import { earnedBy, tallyOf, tidyRoom } from '../client/room-rules.js';

export function createRooms({ sql, marks = () => [], wallet, credit, course, spoken, quests }) {
  const count = (s, u) => sql(s).get(u).n, free = new Set(SHOP.filter(x => x.price === 0).map(x => x.id)), questIds = new Set(quests.map(q => q.id)), told = new WeakMap();
  function tally(u) {
    const c = course(u); let talks = told.get(c); if (!talks) told.set(c, talks = new Set(spoken(c)));
    const from = new Set(marks(u)), own = (n, rows) => rows.filter(r => !from.has(markOf[n](r))); // what came from a progress file earns nothing until it's done here
    return tallyOf({
      cards: sql('SELECT item, skill FROM cards WHERE user=?').all(u), journeys: own('journeys', sql('SELECT id FROM journeys WHERE user=?').all(u)).map(j => j.id), scenes: own('scenes', sql('SELECT id, ending FROM scenes WHERE user=?').all(u)), exams: count('SELECT count(*) n FROM exams WHERE user=?', u),
      writing: own('writing', sql('SELECT item FROM writing WHERE user=?').all(u)).length, answers: count('SELECT count(*) n FROM reviews WHERE user=?', u), days: count("SELECT count(*) n FROM wallet WHERE user=? AND key>='tap:' AND key<'tap;'", u),
    }, { byId: c.byId, stations: c.stations, journeys: c.journeys, quests: questIds, talks });
  }
  const all = u => sql('SELECT place, name, look, things, ts FROM rooms WHERE user=? ORDER BY place').all(u).map(r => ({ place: r.place, name: r.name, look: JSON.parse(r.look), things: JSON.parse(r.things), ts: r.ts }));
  const mine = u => { const owned = new Set(wallet(u).owned); return id => free.has(id) || owned.has(id); };
  return {
    tally, all,
    // After two lots of progress were put together: an arrangement that came along keeps only what's owned here.
    check(u) { const owns = mine(u); for (const r of all(u)) { const t = tidyRoom(r, owns); if (!t) sql('DELETE FROM rooms WHERE user=? AND place=?').run(u, r.place); else if (JSON.stringify([t.name, t.look, t.things]) !== JSON.stringify([r.name, r.look, r.things])) sql('UPDATE rooms SET name=?, look=?, things=? WHERE user=? AND place=?').run(t.name, JSON.stringify(t.look), JSON.stringify(t.things), u, r.place); } },
    // Saves everything that's been earned and isn't saved yet. What's been given stays, whatever happens to the count later.
    grant(u) { const y = tally(u), fresh = earnedBy(y).filter(id => credit(u, 'gift:' + id, 0) > 0); return { fresh, tally: y }; },
    // The newest arrangement wins, as with handwriting. One that arrives late changes nothing.
    save(u, body, now) {
      const r = tidyRoom(body, mine(u)); if (!r) return false; const ts = Math.min(now, Number.isFinite(body.ts) && body.ts > 0 ? Math.round(body.ts) : now);
      sql('INSERT INTO rooms VALUES(?,?,?,?,?,?) ON CONFLICT DO UPDATE SET name=excluded.name, look=excluded.look, things=excluded.things, ts=excluded.ts WHERE excluded.ts>=rooms.ts').run(u, r.place, r.name, JSON.stringify(r.look), JSON.stringify(r.things), ts); return true;
    },
  };
}
