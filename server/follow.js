// The device's half of syncing (server/SYNCING.md). The phone apps run this over IndexedDB and the desktop app over SQLite, so the two can't drift apart.
// d: family(told) keeps the account's parental controls, and says if that changed anything (server/PARENTAL.md). put() gets what the server locks itself, for settings.
// link and setLink(l). events(), setEvent(e), dropEvent(e) and touched(events). row(tab, key), put(tab, row), drop(tab, key), clear(), counts(). backup(id, how) copies what's here first.
const MOST = 500, ROOM = 3e6, TOUCHED = 20000;
export const EXAM = r => `${r.level}\n${r.ts}\n${r.seconds}`;
export const KEY = { cards: r => r.item + '\n' + r.skill, reviews: r => r.id, journeys: r => r.id, scenes: r => r.id + '\n' + r.ending, writing: r => r.item, wallet: r => r.key, express: r => r.scope, rooms: r => r.place, exams: EXAM, stamps: r => r.id, watched: r => r.id + '\n' + r.what, brought: r => r.mark, settings: () => '' };
// The pictures these stamps need that aren't here yet.
export const wanted = (stamps, has) => [...new Set(stamps.map(s => s?.design?.picture?.id).filter(Boolean))].filter(id => !has(id));
export const newId = () => [...globalThis.crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
export const event = (kind, body, touched, at = Date.now(), zone = new Date().getTimezoneOffset()) => { const { day, zone: _, ...rest } = body; return { id: newId(), kind, at, zone, body: rest, touched }; };
// done: the server has it, and its rows haven't come back yet. held: this server is too old for it, so it waits for an update and its rows are left alone.
const waiting = (d, l = d.link) => d.events().filter(e => !e.done && !(e.held && e.held === l.version));
export const left = d => (d.link ? d.events().filter(e => !e.done).length : 0);

// The next thing to send. Changes are only asked for once everything here is on its way.
export function out(d) {
  const all = waiting(d), events = []; let size = 0; for (const { id, kind, at, zone, body } of all) { size += JSON.stringify(body).length; if (events.length && (events.length >= MOST || size > ROOM)) break; events.push({ id, kind, at, zone, body }); }
  const held = d.events().filter(e => e.held && !all.includes(e)), skip = new Set(d.touched(held).map(t => t.join('\n'))), touched = d.touched(d.events().filter(e => !held.includes(e))).filter(t => !skip.has(t.join('\n'))), whole = events.length === all.length;
  return { body: { copy: d.link.copy, now: Date.now(), events, pull: whole ? { since: d.link.since, touched: touched.slice(0, TOUCHED), own: d.link.own || '' } : null }, full: whole && touched.length > TOUCHED };
}
const same = (a, b) => JSON.stringify(a && Object.entries(a).sort()) === JSON.stringify(b && Object.entries(b).sort());
// The server's answer. If something was saved here while it was on its way, the rows wait, or they'd undo it.
export function take(d, a) {
  const news = d.family(a.controls), guards = a.controls?.on ? a.controls.locks : [];
  const ok = new Set(a.done), no = new Map(a.refused.map(r => [r.id, r.why])); let lost = 0;
  for (const e of d.events()) if (ok.has(e.id) || no.get(e.id) === 'bad') { if (!ok.has(e.id)) lost++; d.setEvent({ ...e, body: null, held: undefined, done: true }); } else if (no.has(e.id)) d.setEvent({ ...e, held: a.version || 'old' });
  const link = { ...d.link, name: a.name, version: a.version, lost: (d.link.lost || 0) + lost }, late = d.events().some(e => !e.done && !(e.held && e.held === (a.version || 'old'))); if (!a.rows || late) { d.setLink(link); return { again: true, changed: news, left: left(d) }; }
  const held = new Set(d.touched(d.events().filter(e => e.held)).map(t => t.join('\n'))), mine = new Set(d.touched(d.events()).map(t => t.join('\n'))); let changed = news;
  const mind = (tab, key) => { const k = tab + '\n' + key; if (held.has(k)) return false; if (!mine.has(k)) changed = true; return true; };
  for (const [tab, rows] of Object.entries(a.rows)) if (Object.hasOwn(KEY, tab)) for (const r of rows) { const key = KEY[tab](r), was = d.row(tab, key); if (same(was, r)) continue; if (mind(tab, key)) d.put(tab, r, guards); }
  if (a.own) d.setOwn(a.own);
  for (const [tab, key] of a.gone) if (Object.hasOwn(KEY, tab) && tab !== 'stamps' && d.row(tab, key) && mind(tab, key)) d.drop(tab, key);
  for (const e of d.events()) if (e.done) d.dropEvent(e);
  // Both sides should now have the same number of everything. If they don't, something was missed, and it's all fetched again.
  const here = d.counts(), odd = !a.more && !held.size && Object.entries(a.counts).some(([t, n]) => Object.hasOwn(here, t) && here[t] !== n);
  d.setLink({ ...link, copy: a.copy, since: a.seq, course: a.course, ...(a.own && { own: a.own.tag }), ...(!a.more && { last: Date.now(), state: 'ok', why: null }) }); return { again: a.more, full: odd, changed, left: left(d), course: a.course };
}
// Everything from the server, in place of everything here. pages: its answers from since 0, in order.
export function replace(d, { link, pages, id, keep }) {
  if (keep) d.backup(id, 'server'); const rows = {}; for (const p of pages) { for (const [tab, list] of Object.entries(p.rows)) if (Object.hasOwn(KEY, tab)) for (const r of list) (rows[tab] ??= new Map()).set(KEY[tab](r), r); for (const [tab, key] of p.gone) rows[tab]?.delete(key); }
  const told = pages.at(-1).controls; d.family(told); d.clear(); for (const e of d.events()) d.dropEvent(e); for (const [tab, m] of Object.entries(rows)) for (const r of m.values()) d.put(tab, r, told?.on ? told.locks : []);
  const a = pages.at(-1); if (a.own) d.setOwn(a.own); d.setLink({ ...d.link, ...link, ...(a.own && { own: a.own.tag }), copy: a.copy, since: a.seq, course: a.course, name: a.name, version: a.version, last: Date.now(), state: 'ok', why: null }); return { left: 0, course: a.course };
}
