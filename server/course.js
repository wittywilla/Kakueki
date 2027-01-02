// Keeps the course safe to change: checks edits, carries progress across renames, and remembers what each version added.
import { carryStamps } from './stamps.js';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { QUESTS } from '../client/quests.js';
import { paperInfo } from './exam.js';
import { gradedInfoOf } from './overall.js';
import { MANGA } from '../client/manga-data.js';
import { ANIME } from '../client/anime-list.js';
import { STATION_SCENES } from '../client/stamp-station.js';

// Everything progress can be attached to: items, plus j: for stories and quests, s: for manga and animated quests.
export const allIds = c => [...c.items.map(i => i.id), ...(c.places || []).map(p => p.id), ...c.journeys.map(j => 'j:' + j.id), ...QUESTS.map(q => 's:' + q.id), ...MANGA.map(m => 's:' + m.id), ...ANIME.map(a => 's:' + a.id), ...spokenIds(c).map(id => 's:' + id), ...(c.away || [])];
// Conversations, radio episodes, newspaper articles and the special moments at My Station. A copy of the course kept from an older version has none.
// The little that saving progress needs to know about a course.
export const slim = (c, moves, at = new Map(c.items.map((i, n) => [i.id, n]))) => ({
  rooms: { kinds: c.journeys.map(j => j.kind), stations: c.stations.map(s => [s.line, s.items.map(i => at.get(i))]), quests: QUESTS.map(q => q.id), talks: spokenIds(c) }, // what My Room counts. Stops name their words by number, which is much shorter
  etag: c.etag, version: c.course.version, complete: c.complete, items: c.items.map(({ id, kind, level, script }) => ({ id, kind, level, script })), lessons: c.stations.flatMap(s => s.lessons), places: c.places.map(p => p.id), stops: c.stations.map(({ id, line, items }) => ({ id, line, items })), journeys: c.journeys.map(j => j.id), moves: [...moves],
  endings: { ...Object.fromEntries(ANIME.map(a => [a.id, ['good', 'oops']])), ...Object.fromEntries(MANGA.map(m => [m.id, m.pick ? m.pick.options.map(o => o.end) : ['read']])), ...Object.fromEntries(spokenIds(c).map(id => [id, ['done']])), ...Object.fromEntries(QUESTS.map(q => [q.id, Object.keys(q.endings)])) },
  examInfo: Object.fromEntries(Object.entries(c.exams).map(([l, qs]) => [l, paperInfo(qs)])), gradedInfo: gradedInfoOf(c.exams),
});
export const spokenIds = c => [...(c.spoken?.talks || []), ...(c.spoken?.radio || []), ...(c.spoken?.news || []), ...(c.spoken?.briefs || [])].map(t => t.id).concat(c.spoken?.station?.length ? STATION_SCENES : []);
export const nameOf = i => i.word || i.phrase || i.char || i.title;

// content/moves.txt: "old id -> new id" carries progress over, "old id -> -" retires something on purpose.
export function parseMoves(text) {
  const m = new Map();
  for (const l of text.split('\n').map(s => s.trim())) { if (!l || l.startsWith('//')) continue; const [a, b, ...x] = l.split(' -> '); if (!a || !b || x.length) throw new Error(`moves.txt: "${l}" should read "old id -> new id"`); if (m.has(a)) throw new Error(`moves.txt: ${a} is moved twice`); m.set(a.trim(), b.trim()); }
  const out = new Map();
  for (const a of m.keys()) { let b = a, n = 0; while (m.has(b)) { b = m.get(b); if (++n > m.size) throw new Error(`moves.txt: ${a} goes round in a circle`); } out.set(a, b); }
  return out;
}
export const readMoves = dir => { const f = join(dir, 'moves.txt'); return existsSync(f) ? parseMoves(readFileSync(f, 'utf8')) : new Map(); };
// course.json lists the releases. course.lock.txt lists every id, the version that put it where it is, and its stop.
export function readRelease(dir) {
  const a = join(dir, 'course.json'), b = join(dir, 'course.lock.txt'), info = existsSync(a) ? JSON.parse(readFileSync(a, 'utf8')) : { versions: [{ version: 1, name: 'First course', note: '' }] };
  const lock = new Map(), stops = new Map(); if (existsSync(b)) for (const l of readFileSync(b, 'utf8').split('\n').filter(Boolean)) { const [id, v, stop] = l.split('\t'); lock.set(id, +v); if (stop) stops.set(id, stop); }
  return { versions: info.versions, lock, stops };
}

// The version that put each item at its present stop. Adding one word can push others along the line, so something that
// has moved in from another stop counts as new there. A stop keeps its identity through a new name: it is where most of its items were before.
export const stopKey = s => `${s.line}/${s.name}`;
export function arrivals(stations, { lock, stops }, moves, next) {
  const back = new Map([...moves].filter(([, b]) => b !== '-').map(([a, b]) => [b, a])), old = (m, id) => m.get(id) ?? m.get(back.get(id)), since = new Map(); if (!lock.size) return since;
  for (const s of stations) {
    const from = new Map(); for (const id of s.items) { const k = old(stops, id); if (k) from.set(k, (from.get(k) || 0) + 1); }
    const home = [...from].sort((a, b) => b[1] - a[1])[0]?.[0];
    for (const id of s.items) { const v = old(lock, id), k = old(stops, id); since.set(id, v === undefined || (k && k !== home) ? next : v); }
  }
  return since;
}

// Mistakes that would break the app. An edit with any of these is refused, and the last good course stays up.
export function problems(c, moves = new Map()) {
  const out = [], ids = new Set(), all = new Set(allIds(c)), where = i => `${i.level || ''} ${nameOf(i) || i.id}`.trim();
  for (const i of c.items) {
    if (ids.has(i.id)) out.push(`${where(i)}: appears twice`); ids.add(i.id);
    if (/undefined/.test(i.id)) out.push(`${i.id}: a line is missing a "|" field`);
    if (i.kind === 'vocab' && (!i.kana || !i.en || (!i.pos && !i.imported))) out.push(`${where(i)}: needs word|kana|pos|meaning`);
    if (i.kind === 'kanji' && (!i.en || !(i.strokes > 0) || !(i.on?.length || i.kun?.length))) out.push(`${where(i)}: needs readings, a meaning and a stroke count`);
    if (i.kind === 'phrase' && (!i.kana || !i.plain || !i.en)) out.push(`${where(i)}: needs phrase|kana|plain|meaning|register|note`);
    if (i.kind === 'grammar') { if (!i.en || !i.body) out.push(`${where(i)}: needs a meaning and an explanation`); if (!i.examples.length) out.push(`${where(i)}: needs an example`); for (const e of i.examples) if (!/\{[^}]+\}/.test(e.jp) || !e.en || e.wrong.length !== 3) out.push(`${where(i)}: an example needs {a gap}, English and three wrong options`); }
  }
  const placed = new Set(c.stations.flatMap(s => s.items)); for (const id of placed) if (!ids.has(id)) out.push(`${id}: on a stop but not in the course`);
  for (const s of c.stations) if (!s.items.length) out.push(`${s.line} ${s.name}: has nothing on it`);
  const js = new Set(); for (const j of c.journeys) {
    if (js.has(j.id)) out.push(`Story ${j.id}: appears twice`); js.add(j.id); if (!j.order.length) out.push(`Story ${j.id}: has no scenes`);
    for (const s of Object.values(j.scenes)) for (const x of s.steps) { if (x.go && !j.scenes[x.go]) out.push(`Story ${j.id}: goes to "${x.go}", which does not exist`); if (x.choices) { if (!x.choices.some(k => k.grade === 'good')) out.push(`Story ${j.id}: a question has no good answer`); for (const k of x.choices) if (!j.scenes[k.go]) out.push(`Story ${j.id}: a choice goes to "${k.go}", which does not exist`); } }
  }
  for (const j of c.journeys) if (j.next && !js.has(j.next)) out.push(`Story ${j.id}: is followed by "${j.next}", which does not exist`);
  for (const [a, b] of moves) { if (all.has(a)) out.push(`moves.txt: ${a} is still in the course, so it cannot be moved`); if (b !== '-' && !all.has(b)) out.push(`moves.txt: ${a} moves to ${b}, which is not in the course`); }
  return out;
}

// Compares the course with its last release. "lost" would cost learners progress; "guess" is the likely new home.
export function compare(c, lock, moves) {
  const now = new Set(allIds(c)), added = [...now].filter(id => !lock.has(id)), lost = [...lock.keys()].filter(id => !now.has(id) && !moves.has(id)), used = new Set(moves.values());
  const free = added.filter(id => !used.has(id)), split = id => id.split(':');
  const guess = id => { const [k, a, b] = split(id); return free.find(x => { const [k2, a2, b2] = split(x); return k === k2 && (k === 'g' ? b === b2 : a === a2 || (k === 'v' && b === b2)); }); };
  return { added: free, lost: lost.map(id => ({ id, guess: guess(id) })) };
}

// Carries every learner's history to the new ids. Nothing is deleted without a stronger or equal memory taking its place.
export function applyMoves(db, moves, dataDir) {
  const live = [...moves].filter(([, b]) => b !== '-'); if (!live.length) return 0;
  const strip = s => s.replace(/^[js]:/, ''), T = [['cards', 'item', /^[^js]:/], ['reviews', 'item', /^[^js]:/], ['writing', 'item', /^[^js]:/], ['journeys', 'id', /^j:/], ['scenes', 'id', /^s:/]];
  const jobs = live.flatMap(([a, b]) => T.filter(t => t[2].test(a)).map(([t, col]) => [t, col, strip(a), strip(b)])).filter(([t, col, a]) => db.prepare(`SELECT 1 FROM ${t} WHERE ${col}=? LIMIT 1`).get(a));
  if (!jobs.length) { carryStamps(db, live); return 0; }
  if (dataDir && dataDir !== ':memory:') { const d = join(dataDir, 'backups'); mkdirSync(d, { recursive: true }); db.prepare('VACUUM INTO ?').run(join(d, `before-course-change-${Date.now()}.db`)); }
  db.exec('BEGIN IMMEDIATE');
  try {
    // What came from a progress file is still known to have come from one under its new name.
    for (const [a, b] of live) {
      if (/^j:/.test(a)) db.prepare("DELETE FROM brought WHERE mark=?1 AND EXISTS(SELECT 1 FROM journeys j WHERE j.user=brought.user AND j.id=?2)").run(a, b.slice(2));
      const [x, y] = /^s:/.test(a) ? [a + ':', b + ':'] : /^j:/.test(a) ? [a, b] : ['w:' + a, 'w:' + b]; db.prepare(`UPDATE OR REPLACE brought SET mark=?2||substr(mark,length(?1)+1) WHERE ${/^s:/.test(a) ? 'substr(mark,1,length(?1))' : 'mark'}=?1`).run(x, y);
    }
    for (const [t, col, a, b] of jobs) {
      if (t === 'cards') db.prepare('DELETE FROM cards WHERE item=?1 AND EXISTS(SELECT 1 FROM cards o WHERE o.user=cards.user AND o.skill=cards.skill AND o.item=?2 AND o.s>cards.s)').run(b, a);
      if (t === 'journeys') db.prepare('DELETE FROM journeys WHERE id=?1 AND EXISTS(SELECT 1 FROM journeys o WHERE o.user=journeys.user AND o.id=?2 AND o.best*max(journeys.total,1)>journeys.best*max(o.total,1))').run(b, a);
      if (t === 'writing') db.prepare('DELETE FROM writing WHERE item=?1 AND EXISTS(SELECT 1 FROM writing o WHERE o.user=writing.user AND o.item=?2 AND o.stage>writing.stage)').run(b, a);
      db.prepare(`UPDATE OR IGNORE ${t} SET ${col}=? WHERE ${col}=?`).run(b, a); db.prepare(`DELETE FROM ${t} WHERE ${col}=?`).run(a);
    }
    carryStamps(db, live); db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return jobs.length;
}
