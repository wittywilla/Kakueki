// The owner's lessons, a layer on top of the built-in course. It all lives in the data folder, so an update never overwrites it and the built-in course is never touched.
// lessons/ has the built-in files they changed, and lessons-base/ has each of those as it was when they last matched up with ours, so an update can go in underneath.
// lessons-own/ has one file for each lesson of their own (server/own.js). lessons-kept/ has what they had before putting an original back. lessons.json has what's switched off.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { loadContent } from './content.js';
import { allIds, compare, parseMoves, problems, readMoves, readRelease } from './course.js';
import { ROOMS, isOwn, sections } from './own.js';
import { changes, merge } from './merge.js';
import { differences, pieces } from './pieces.js';

const KEEP = 20, MOVES = 'moves.txt', hash = t => createHash('sha256').update(t).digest('hex').slice(0, 16);
export const EDITABLE = /^(vocab-n[1-5](-\d+)?|examples-n[1-5](-\d+)?|kanji(-\d+)?|grammar(-\d+)?|ekimae|tokyo|visiting|living|journeys[\w-]*|talks-[\w-]+|radio[\w-]*|news-n[\w-]*|briefs-n[1-5]|talk-people|talk-words|news-words|brief-words|pitch|moves)\.txt$/;
class Refused extends Error { constructor(status, msg, more) { super(msg); this.status = status; this.more = more; } }
export const LAYER = ['lessons', 'lessons-own', 'lessons-base', 'lessons-history', 'lessons-kept', 'lessons-voice', 'lessons.json']; // everything a backup needs
const GAP = '\u0001', NOTICES = 30, MONTHS = 90 * 86400000, lined = s => s + (s && !s.endsWith('\n') ? '\n' : '');

export function createLessons(dataDir, official) {
  const mine = join(dataDir, 'lessons'), owned = join(dataDir, 'lessons-own'), live = join(dataDir, 'lessons-live'), old = join(dataDir, 'lessons-history'), based = join(dataDir, 'lessons-base'), keptIn = join(dataDir, 'lessons-kept'), note = join(dataDir, 'lessons.json');
  const read = f => (existsSync(f) ? readFileSync(f, 'utf8') : null), ls = (d, ok) => (existsSync(d) ? readdirSync(d).filter(ok) : []), edited = () => ls(mine, f => EDITABLE.test(f)), owns = () => ls(owned, isOwn).sort();
  const write1 = (at, t) => { mkdirSync(join(at, '..'), { recursive: true }); writeFileSync(at + '.new', t); renameSync(at + '.new', at); };
  // off: { lesson: { ts, items } }. seen: the original a changed file was last compared with. stuck: changed files an update couldn't go into. held: those that can't be used at all for now, so ours is. news: what the last update did.
  const state = (() => { let s = null; try { s = JSON.parse(read(note) || '{}'); } catch { /* starts again, which loses nothing but the switches */ } return s?.v === 2 ? s : { v: 2, off: {}, seen: {}, stuck: {}, held: [], news: null, notices: [], from1: s || {} }; })(), keep = () => write1(note, JSON.stringify(state));
  let said = () => ({}); // the lines of their own with a recording, from own-voice.js
  const home = f => join(isOwn(f) ? owned : mine, f), base = f => (isOwn(f) ? '' : read(join(official, f)) ?? ''), text = f => read(home(f)) ?? base(f), baseOf = f => read(join(based, f)) ?? base(f);
  // Every word and grammar point in a folder, found without loading the course.
  const idsIn = d => { const ids = new Set(); let level; for (const f of ls(d, f => /^(vocab-n\d|grammar|kanji|ekimae|tokyo|visiting|living|journeys|talks|radio|news-n).*\.txt$/.test(f))) for (const l of read(join(d, f)).split('\n')) { const first = l.split('|')[0].trim(); if (/^[ket]/.test(f) && !f.startsWith('talks')) { if (first && l[0] !== '#') ids.add(f[0] === 'k' ? 'k:' + first : `p:${f[0] === 'e' ? 'EK' : 'TK'}:${first}`); } else if (/^[jtrn]/.test(f)) { if (l.startsWith('@ ')) ids.add((f[0] === 'j' ? 'j:' : 's:') + first.slice(2).trim()); } else if (f[0] === 'v') { const p = l.split('|'); if (l[0] !== '#' && p.length > 1) ids.add(`v:${p[0]}:${p[1]}`); } else if (l.startsWith('# ')) level = l.slice(2).trim(); else if (l.startsWith('@ ')) ids.add(`g:${level}:${l.slice(2).split('|')[0]}`); } return ids; };
  const ownIds = d => { const ids = new Set(); for (const f of ls(join(d, 'own'), isOwn)) try { const s = sections(read(join(d, 'own', f))), level = s.lesson.map(l => l.split('|').map(x => x.trim())).find(p => p[0] === 'level')?.[1]; for (const l of s.words || []) if (l) ids.add('v:' + l.split('|').slice(0, 2).map(x => x.trim()).join(':')); for (const l of s.grammar || []) if (l[0] === '@') ids.add(`g:${level}:${l.slice(1).split('|')[0].trim()}`); } catch { /* left out of the course as well */ } return ids; };
  // The built-in course by itself: its stops, and which stop each word is at.
  let ours = null; const stampOf = ds => ds.flatMap(d => ls(d, f => f.endsWith('.txt')).map(f => { const s = statSync(join(d, f)); return f + s.mtimeMs + s.size; })).join();
  function builtIn() {
    const s = stampOf([official]); if (ours?.s === s) return ours; const c = loadContent(dataDir, official), stops = c.stations.map(x => ({ id: x.id, key: `${x.line}/${x.name}`, line: x.line, name: x.name, jp: x.jp, items: x.items }));
    const more = [...c.journeys.map(j => ({ key: 'j:' + j.id, kind: j.kind, name: j.en, jp: j.title, level: 'N' + (6 - j.level) })), ...['talks', 'radio', 'news'].flatMap(k => c.spoken[k].map(t => ({ key: 's:' + t.id, kind: k === 'talks' ? 'talk' : k, name: t.en, jp: t.title, level: t.level, stop: k === 'talks' ? t.stop : undefined })))];
    return ours = { s, etag: c.etag, stops, more, at: new Map(stops.flatMap(x => x.items.map(i => [i, x.key]))), byKey: new Map(stops.map(x => [x.key, x])) };
  }
  // A stop that's switched off is found again by what's in it, if an update gave it another name.
  const offNow = () => Object.entries(state.off).map(([key, o]) => { const b = builtIn(); if (/^[js]:/.test(key)) return { key, without: key }; const s = b.byKey.get(key) || b.stops.filter(x => x.line === key.split('/')[0]).map(x => [x, o.items.filter(i => x.items.includes(i)).length]).filter(x => x[1] * 2 >= o.items.length).sort((x, y) => y[1] - x[1])[0]?.[0]; return { key, stop: s }; });
  const notices = () => state.notices.filter(n => Date.now() - n.ts < MONTHS);
  // Builds a complete course folder: the built-in files, then the owner's, then any being tried out. A text of null takes an own lesson away.
  function build(dir, extra = {}, renamed = read(join(owned, MOVES)), { original = false, skip = state.held } = {}) {
    rmSync(dir, { recursive: true, force: true }); cpSync(official, dir, { recursive: true }); mkdirSync(join(dir, 'own'), { recursive: true }); const at = f => join(dir, isOwn(f) ? 'own' : '', f), theirs = original ? [] : edited().filter(f => !skip.includes(f) || f in extra);
    for (const f of [...theirs, ...owns()]) writeFileSync(at(f), read(home(f))); for (const [f, t] of Object.entries(extra)) if (t === '' && isOwn(f)) rmSync(at(f), { force: true }); else writeFileSync(at(f), t);
    // Our own renames only count where they still make sense next to what the owner has: a word they kept isn't renamed, and theirs come first.
    if (theirs.length || Object.keys(extra).some(f => !isOwn(f))) { const m = (read(join(dir, MOVES)) ?? '').split('\n'), from = new Set(base(MOVES).split('\n').filter(l => / -> /.test(l))); if (from.size) { const ids = idsIn(dir), pair = l => l.split(' -> ').map(x => x.trim()), had = new Set(m.filter(l => / -> /.test(l) && !from.has(l)).map(l => pair(l)[0])), all = new Set(m.filter(l => / -> /.test(l)).map(l => pair(l)[0])); writeFileSync(join(dir, MOVES), m.filter(l => { if (!from.has(l)) return true; const [a, b] = pair(l); return !ids.has(a) && !had.has(a) && (b === '-' || !/^[vgkpj]:/.test(b) || ids.has(b) || all.has(b)); }).join('\n')); } }
    // Renames inside own lessons go last, and only those that still make sense, so an update to the course can never clash with them.
    if (renamed) { const ids = new Set([...idsIn(dir), ...ownIds(dir)]), m = read(join(dir, MOVES)) ?? '', had = parseMoves(m), keep = [...parseMoves(renamed)].filter(([a, b]) => !ids.has(a) && !had.has(a) && ids.has(b)); if (keep.length) writeFileSync(join(dir, MOVES), lined(m) + keep.map(([a, b]) => `${a} -> ${b}\n`).join('')); }
    const off = original ? [] : offNow(), touched = theirs.length || Object.keys(extra).some(f => !isOwn(f));
    writeFileSync(join(dir, 'layer.json'), JSON.stringify({ ...(touched && { stops: builtIn().stops.map(({ id, key, items }) => ({ id, key, items })) }), off: off.map(o => o.stop?.id).filter(Boolean), without: off.map(o => o.without).filter(Boolean), notices: original ? [] : notices(), ...said() }));
    return dir;
  }
  const loads = (d, { moves = readMoves(d) } = {}) => { const c = loadContent(dataDir, d); return { c, moves, bad: problems(c, moves) }; }, sound = (extra, opt) => { const d = join(dataDir, 'lessons-try'); try { build(d, extra, undefined, opt); const { bad } = loads(d); return bad[0] || null; } catch (e) { return e.message; } finally { rmSync(d, { recursive: true, force: true }); } };
  // Puts an update to Kakueki underneath what the owner changed. What they didn't touch is updated. Where both changed the same lines, theirs stay until they choose.
  function bring() {
    const due = edited().filter(f => { if (!existsSync(join(official, f)) && f !== MOVES) return false; if (!existsSync(join(based, f))) adopt(f); return read(join(based, f)) !== base(f) && state.seen[f] !== hash(base(f)); }); const other = edited().length > 0 && state.built !== builtIn().etag; if (!due.length && !other) return;
    const fresh = Object.fromEntries(due.map(f => [f, merge(baseOf(f), text(f), base(f))])), good = {}, done = [];
    const all = due.length > 0 && sound(Object.fromEntries(due.map(f => [f, fresh[f].text]))) === null; for (const f of due) { const why = all ? null : sound({ ...good, [f]: fresh[f].text }); if (why) state.stuck[f] = why; else { good[f] = fresh[f].text; delete state.stuck[f]; } state.seen[f] = hash(base(f)); done.push({ file: f, choices: fresh[f].clashes.length, stuck: !!why }); }
    for (const [f, t] of Object.entries(good)) { if (t !== text(f)) remember(f); if (t === base(f)) rmSync(home(f), { force: true }); else write1(home(f), t); if (t === base(f)) forget(f); else write1(join(based, f), fresh[f].base); }
    // Theirs must never stop the course. If a changed file can't be used with the new course at all, ours takes its place until it's put right.
    state.held = []; if ((other || Object.keys(state.stuck).length) && sound({})) { const one = edited().find(f => !sound({}, { skip: [f] })); state.held = one ? [one] : edited(); }
    state.built = builtIn().etag; if (done.length || state.held.length) state.news = { ts: Date.now(), files: done }; keep();
  }
  // Changes made before Kakueki kept a copy of the original. If ours hasn't changed since, that is the original. Otherwise every difference is left for the owner to look at.
  function adopt(f) {
    const was = state.from1?.[f]; if (!was || was === hash(base(f))) return write1(join(based, f), base(f)); const a = text(f).split('\n'), b = base(f).split('\n'), out = [...a]; for (const [p, q, r, t] of changes(a, b).reverse()) out.splice(p, q - p, ...(r === t ? [] : [GAP])); write1(join(based, f), out.join('\n'));
  }
  const forget = f => { rmSync(join(based, f), { force: true }); delete state.seen[f]; delete state.stuck[f]; state.held = state.held.filter(x => x !== f); };
  const dir = () => { bring(); return edited().length || owns().length || Object.keys(state.off).length || notices().length || Object.keys(said().said || {}).length ? build(live) : official; };
  // What the course holds right now, remembered until a file changes.
  let now = null; const stamp = () => stampOf([official, mine, owned]) + Object.keys(state.off).join();
  function course() { const s = stamp(); if (now?.s !== s) { let c = null; try { c = loadContent(dataDir, dir()); } catch { /* nothing to compare with */ } now = { s: stamp(), c, ids: new Set(c ? allIds(c) : []) }; } return now; } const current = () => course().ids;
  // errors: why it can't be used. lost: what would leave someone's progress without a home, and where it probably belongs.
  function check(extra, renamed) {
    const had = current(), d = build(join(dataDir, 'lessons-try'), extra, renamed);
    try {
      let c, moves; try { moves = readMoves(d); c = loadContent(dataDir, d); } catch (e) { return { errors: [e.message], lost: [], ids: new Set() }; }
      const ids = new Set(allIds(c)), errors = [...c.held.filter(x => x.file in extra).map(x => x.why), ...problems(c, moves)], { lock } = readRelease(d), seen = new Map([...lock, ...[...had].map(id => [id, 1])]);
      if (Object.keys(extra).some(f => /^(talks|radio|news-n)/.test(f))) for (const t of [...c.spoken.talks, ...c.spoken.news]) if (!ROOMS.includes(t.scene)) errors.push(`${t.id}: there is no picture "${t.scene}"`);
      return { errors: errors.slice(0, 12), lost: compare(c, seen, moves).lost, ids, lock, c };
    } finally { rmSync(d, { recursive: true, force: true }); }
  }
  const known = f => { if (!isOwn(f) && (!EDITABLE.test(f) || (!existsSync(join(official, f)) && f !== MOVES))) throw new Refused(404, 'No such lesson file.'); };
  const past = f => ls(old, x => x.startsWith(f + '.') && /\d$/.test(x)).sort();
  // Keeps a file as it is now, with the original it belongs to, so going back after an update still has the update in it.
  function remember(f) { mkdirSync(old, { recursive: true }); let n = Date.now(); while (existsSync(join(old, `${f}.${String(n).padStart(15, '0')}`))) n++; const at = join(old, `${f}.${String(n).padStart(15, '0')}`); if (!isOwn(f)) writeFileSync(at + '.base', baseOf(f)); writeFileSync(at, text(f)); for (const x of past(f).slice(0, -KEEP)) forgetPast(x); }
  const forgetPast = x => { rmSync(join(old, x), { force: true }); rmSync(join(old, x + '.base'), { force: true }); };
  function put(f, t, from) {
    remember(f); if (isOwn(f)) { if (t) write1(home(f), t); else rmSync(home(f), { force: true }); return; }
    if (t === base(f)) { rmSync(home(f), { force: true }); forget(f); return; } const b = from ?? baseOf(f); write1(home(f), t); write1(join(based, f), b); if (state.held.includes(f) || state.stuck[f]) { delete state.stuck[f]; if (b !== base(f)) delete state.seen[f]; state.held = state.held.filter(x => x !== f); }
  }
  // Takes out every line about something that's back in the course. What was moved on from it is sent back, if that's gone now.
  function heal(m, ids) { const back = []; const left = m.split('\n').filter(l => { const [a, b] = l.trim().split(' -> ').map(x => x?.trim()); if (!b || l.trim().startsWith('//') || !ids.has(a)) return true; if (b !== '-' && !ids.has(b)) back.push([b, a]); return false; }).join('\n'), taken = parseMoves(left); return lined(left) + back.filter(([b]) => !taken.has(b)).map(([b, a]) => `${b} -> ${a}\n`).join(''); }
  const clean = t => { t = String(t).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'); return t && !t.endsWith('\n') ? t + '\n' : t; };
  // Works out where every rename leaves saved progress, then tries the whole course once more. Nothing is written until it all fits.
  function settle(files, pairs, going) {
    const extra = { ...files }, f = Object.keys(files)[0], own = isOwn(f), t = files[MOVES], where = own ? read(join(owned, MOVES)) ?? '' : t ?? text(MOVES); let r = check(extra); if (r.errors.length && !(r.ids.size && r.errors.every(e => e.startsWith('moves.txt:')))) return { r, extra };
    let m = heal(where, r.ids); const had = parseMoves(m), aims = new Set(had.values()), add = pairs(r).filter(([a, b]) => !had.has(a) && (b !== '-' || r.lock?.has(a) || aims.has(a))); // a retired word only needs a line if it was released, or if something was moved to it
    m = lined(m) + add.map(([a, b]) => `${a} -> ${b}\n`).join(''); const changed = add.length > 0 || lined(where) !== m;
    if (changed && !own && t === undefined) extra[MOVES] = m; if (changed) r = check(extra, own ? m : undefined); if (going) r = { ...r, lost: r.lost.filter(x => r.lock?.has(x.id)) }; return { r, extra, renamed: own && changed ? m : null };
  }
  // What learners are told when a lesson they've started changes: the latest about each stop, never what's in a draft.
  const tell = (what, s) => { if (!s?.id) return; state.notices = [{ ts: Date.now(), what, id: s.id, line: s.line, name: s.name, jp: s.jp, items: s.items }, ...notices().filter(n => n.id !== s.id)].slice(0, NOTICES); };
  function commit({ r, extra, renamed, bases = {} }, what = 'changed') {
    // A word that only moved along to the next stop isn't a change anyone needs to hear about.
    const was = new Map((course().c?.stations || []).map(s => [s.id, s])), a = now.c?.byId, z = r.c.byId, same = new Map(), kept = i => same.get(i) ?? (same.set(i, JSON.stringify(a.get(i)) === JSON.stringify(z.get(i))), same.get(i)), to = new Map((r.c?.stations || []).map(s => [s.id, s]));
    for (const [id, s] of was) if (!to.has(id)) tell('off', s); else if (s.name !== to.get(id).name || ![...s.items, ...to.get(id).items].every(kept)) tell(what, to.get(id)); for (const [id, s] of to) if (!was.has(id) && state.notices.some(n => n.id === id && n.what === 'off')) tell('back', s);
    for (const [k, v] of Object.entries(extra)) put(k, v, bases[k]); if (renamed !== null) write1(join(owned, MOVES), renamed); keep(); now = { s: stamp(), c: r.c, ids: r.ids };
  }
  // Everything that's different from the built-in course, lesson by lesson. Stops go by the name they have in ours.
  function different() {
    const b = builtIn(), c = course().c, live = new Map((c?.stations || []).filter(s => !s.own).map(s => [`${s.line}/${s.name}`, b.stops.find(x => x.id === s.id)?.key])), mineAt = new Map((c?.stations || []).filter(s => !s.own).flatMap(s => s.items.map(i => [i, live.get(`${s.line}/${s.name}`) || `${s.line}/${s.name}`])));
    return edited().map(f => ({ file: f, hunks: differences(f, base(f), text(f), b.at, new Map([...b.at, ...mineAt])).map(h => ({ ...h, keys: [...new Set(h.keys.map(k => live.get(k) || k))] })) }));
  }
  // Where each lesson starts: { file, at }, so it can be opened at the right place.
  const places = () => { const b = builtIn(), at = new Map(); for (const f of readdirSync(official).filter(f => EDITABLE.test(f) && !/^(examples|kanji|grammar|briefs)/.test(f))) pieces(f, text(f)).forEach((p, i) => { const k = /^(vocab|ekimae|tokyo|visiting|living)/.test(f) ? p.stop : p.id; if (k && !at.has(k)) at.set(k, { file: f, at: i + 1 }); }); for (const s of course().c?.stations || []) if (!s.own) { const k = b.stops.find(x => x.id === s.id)?.key, here = at.get(`${s.line}/${s.name}`); if (k && here && !at.has(k)) at.set(k, here); } return at; };
  const waiting = () => { const b = builtIn(); return edited().filter(f => !state.stuck[f] && existsSync(join(based, f)) && read(join(based, f)) !== base(f)).flatMap(f => { const m = merge(baseOf(f), text(f), base(f)), on = pieces(f, text(f), b.at); return m.clashes.map((c, n) => ({ file: f, n, hash: hash(text(f)), before: c.before.includes(GAP) ? null : c.before, mine: c.mine, ours: c.ours, keys: [...new Set(on.slice(c.mine.length ? c.at : Math.max(0, c.at - 1), c.at + c.mine.length || 1).map(x => x.stop || x.id).filter(Boolean))] })); }); };
  // Saves several files at once, keeping everyone's progress. Used for putting things back, where nobody is asked about renames.
  function swap(files, bases, what) {
    const s = settle(files, r => r.lost.filter(x => x.guess && !r.lock.has(x.id)).map(x => [x.id, x.guess]), true), r = s.r; if (r.errors.length || r.lost.length) throw new Refused(422, 'Going back would break something that was changed later.', { errors: r.errors, lost: r.lost.slice(0, 40), count: r.lost.length }); commit({ ...s, bases: bases || {} }, what);
  }
  return {
    dir,
    list() {
      const mineNow = new Set(edited()), due = new Set(waiting().map(w => w.file));
      return [...new Set([...readdirSync(official), MOVES])].filter(f => EDITABLE.test(f)).sort((x, y) => x.localeCompare(y, 'en', { numeric: true })).map(f => ({ file: f, edited: mineNow.has(f), updated: due.has(f) || f in state.stuck }));
    },
    // The owner's own lessons, with enough to show each one as a stop.
    own() { return owns().map(f => { const o = { file: f, id: f.slice(4, 10), level: '', name: '', jp: '', romaji: '', ts: statSync(home(f)).mtimeMs, undo: past(f).length }; try { for (const l of sections(read(home(f))).lesson) { const [k, ...v] = l.split('|').map(x => x.trim()); if (k === 'level') o.level = v[0]; if (k === 'stop') [o.name, o.jp, o.romaji] = v; } } catch (e) { o.error = e.message; } return o; }); },
    get(f) { known(f); const t = text(f); return { file: f, text: t, hash: hash(t), edited: isOwn(f) ? existsSync(home(f)) : edited().includes(f), undo: past(f).length }; },
    // Looks through every lesson. Each hit is a file, a line number and that line.
    find(q) {
      q = String(q || '').trim().toLowerCase(); const hits = [], tidy = s => s.replace(/\[[^\]]*\]|[{}]/g, '').replace(/([^\x21-\x7e]) +(?=[^\x21-\x7e])/g, '$1').toLowerCase(); if (!q || q.length > 80) return { hits, more: false };
      for (const f of [...owns(), ...this.list().map(x => x.file)]) { const ls = text(f).split('\n'); for (let i = 0; i < ls.length; i++) if (ls[i].toLowerCase().includes(q) || tidy(ls[i]).includes(q)) { if (hits.length === 60) return { hits, more: true }; hits.push({ file: f, line: i + 1, text: ls[i].slice(0, 300) }); } }
      return { hits, more: false };
    },
    // Tries a change without saving it. For an own lesson, it also gives back what learners would get.
    try(f, t) {
      known(f); const r = check({ [f]: clean(t) }), id = f.slice(4, 10), out = { errors: r.errors, lost: r.lost.slice(0, 40), count: r.lost.length }, stop = isOwn(f) && r.c?.stations.find(s => s.own === id); if (!stop) return out;
      const mineOnly = x => x.id === `own-${id}` || x.id.startsWith(`own-${id}-`); return { ...out, stop, items: stop.items.map(i => r.c.byId.get(i)), talks: r.c.spoken.talks.filter(mineOnly), journeys: r.c.journeys.filter(mineOnly), people: Object.fromEntries(Object.entries(r.c.spoken.people).map(([n, p]) => [n, p.voice])) };
    },
    // "keep" says the owner has seen what was renamed or removed. "moves" says where progress goes when the best guess isn't right: { old id: new id or "-" }.
    save(f, t, from, keep, moves) {
      known(f); if (from !== hash(text(f))) throw new Refused(409, 'This lesson changed while you were editing. Yours is still here.');
      t = clean(t); let lost = []; const say = moves && typeof moves === 'object' ? new Map(Object.entries(moves)) : new Map();
      const s = settle({ [f]: t }, r => { lost = r.lost; if (!keep) return []; return r.lost.map(x => { const to = say.get(x.id); return [x.id, to && r.ids.has(to) ? to : say.has(x.id) ? '-' : x.guess || '-']; }); }, keep);
      if (s.r.errors.length) throw new Refused(422, 'This can\'t be saved yet.', { errors: s.r.errors });
      if (lost.length && !keep) throw new Refused(422, 'Some learners\' progress needs a new home.', { lost: lost.slice(0, 40), count: lost.length });
      if (s.r.lost.length) throw new Refused(422, 'This can\'t be saved yet.', { errors: ['Some progress still has nowhere to go. Add those lines to moves.txt yourself.'] });
      commit(s); return this.get(f);
    },
    // If Kakueki was updated since that save, the update goes into the older version too.
    undo(f) { known(f); const x = past(f).at(-1); if (!x) throw new Refused(404, 'There\'s nothing to undo.'); const t = read(join(old, x)), from = read(join(old, x + '.base')), m = !isOwn(f) && from !== null && from !== base(f) ? merge(from, t, base(f)) : null; swap({ [f]: m ? m.text : t }, m && { [f]: m.base }); forgetPast(x); const now = past(f).at(-1); if (now) forgetPast(now); return this.get(f); },
    reset(f) { known(f); if (isOwn(f)) throw new Refused(404, 'This lesson is your own, so there\'s no original to go back to.'); keepMine({ key: f, name: f }, { [f]: base(f) }); return this.get(f); },
    // What's different from the built-in course: every lesson of ours, whether it's changed or off, and what's waiting for the owner to choose.
    layer() {
      const b = builtIn(), d = different(), n = new Map(); for (const f of d) for (const h of f.hunks) for (const k of h.keys) n.set(k, (n.get(k) || 0) + 1); const off = new Set(offNow().flatMap(o => o.stop?.key || o.without || [])), where = places(), mark = x => ({ changes: n.get(x.key) || 0, off: off.has(x.key), ...where.get(x.key) }), known = new Set([...b.stops, ...b.more].map(x => x.key));
      return { stops: b.stops.map(x => ({ key: x.key, id: x.id, line: x.line, name: x.name, jp: x.jp, ...mark(x) })), more: b.more.map(x => ({ ...x, ...mark(x) })), rest: [...n].filter(([k]) => !known.has(k)).map(([key, changes]) => ({ key, changes, files: d.filter(f => f.hunks.some(h => h.keys.includes(key))).map(f => f.file) })), waiting: waiting(), stuck: { ...state.stuck }, held: [...state.held], news: state.news, kept: keptList() };
    },
    // One lesson beside its original: every place where they differ.
    compare(key) { return { key, files: different().map(f => ({ file: f.file, hash: hash(text(f.file)), hunks: f.hunks.filter(h => h.keys.includes(key)).map(({ at, before, after, keys }) => ({ at: at + 1, before, after, with: keys.filter(k => k !== key) })) })).filter(f => f.hunks.length) }; },
    switch(key, on) {
      const b = builtIn(), s = b.byKey.get(key), x = b.more.find(x => x.key === key), at = offNow().filter(o => o.key === key || o.stop?.key === key).map(o => o.key); if (!s && !x && !at.length) throw new Refused(404, 'No such lesson.');
      const live = course().c; if (on) { if (!at.length) return this.layer(); for (const k of at) delete state.off[k]; if (s) tell('back', s); }
      else if (!at.length) { if (s && live && live.stations.filter(x => x.line === s.line && !x.own).length < 2) throw new Refused(400, 'Every line needs at least one lesson, so this one has to stay.'); if (x && /^(story|quest)$/.test(x.kind) && live && live.journeys.filter(j => j.kind === x.kind && !j.id.startsWith('own-')).length < 2) throw new Refused(400, 'This is the last one of its kind, so it has to stay.'); state.off[key] = { ts: Date.now(), items: s?.items || [] }; if (s) tell('off', s); }
      keep(); return this.layer();
    },
    // Puts one lesson back as we made it, and keeps the owner's version so it can come back.
    restore(key) {
      const files = {}; for (const f of different()) { const hs = f.hunks.filter(h => h.keys.includes(key)); if (!hs.length) continue; const t = text(f.file).split('\n'); for (const h of hs.reverse()) t.splice(h.at, h.to - h.at, ...h.before); files[f.file] = t.join('\n'); }
      if (!Object.keys(files).length) throw new Refused(404, 'That lesson is already the original.'); const b = builtIn(); keepMine(b.byKey.get(key) || b.more.find(x => x.key === key) || { key, name: key.replace(/^[vgkpjs]:/, '') }, files); return this.layer();
    },
    // The owner's version again, with anything saved since then left as it is.
    bringBack(id) {
      const k = keptList(true).find(k => k.id === String(id)); if (!k) throw new Refused(404, 'That version is gone.'); const files = {}; for (const [f, { was, then }] of Object.entries(k.files)) { known(f); files[f] = merge(then, was, text(f)).text; }
      swap(files); rmSync(join(keptIn, k.id + '.json'), { force: true }); return this.layer();
    },
    // After an update: keep theirs, or take ours, for one difference or all of them in a file.
    choose(f, n, pick, from) {
      known(f); if (from !== hash(text(f))) throw new Refused(409, 'This lesson changed in the meantime. Have another look.'); const clashes = state.stuck[f] ? [] : merge(baseOf(f), text(f), base(f)).clashes, some = n === null || n === undefined ? clashes : clashes.slice(n, n + 1); if (!some.length) throw new Refused(404, 'There\'s nothing left to choose here.'); if (!['mine', 'ours'].includes(pick)) throw new Refused(400, 'Choose yours or the original.');
      const t = text(f).split('\n'), b = baseOf(f).split('\n'); for (const c of [...some].reverse()) { if (pick === 'ours') t.splice(c.at, c.mine.length, ...c.ours); b.splice(c.from, c.before.length, ...c.ours); } const now = t.join('\n'), then = b.join('\n');
      if (pick === 'ours') swap({ [f]: now }, { [f]: then }); else { write1(join(based, f), then); keep(); } return this.layer();
    },
    seenNews() { state.news = null; keep(); return { ok: true }; },
    // The built-in course with the owner's own lessons, but without their changes to ours. For people who'd rather have the originals.
    original() { if (!owns().length) return official; return build(join(dataDir, 'lessons-original'), {}, undefined, { original: true }); },
    // What the owner changed in our lessons, and the same things as they were. For finding lines that have no recording.
    altered() {
      const c = course().c, o = loadContent(dataDir, official), pick = (c, other) => { const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), by = (l, k) => new Map(l.map(x => [x.id, x])), was = by(other.items), talks = by(other.spoken.talks), js = by(other.journeys); return { items: c.items.filter(i => !i.own && !same(i, was.get(i.id))), talks: [...c.spoken.talks, ...c.spoken.radio].filter(t => !t.id.startsWith('own-') && !same(t, talks.get(t.id) || other.spoken.radio.find(x => x.id === t.id))), journeys: c.journeys.filter(j => !j.id.startsWith('own-') && !same(j, js.get(j.id))), people: Object.fromEntries(Object.entries(c.spoken.people).map(([n, p]) => [n, p.voice])) }; }; return { now: pick(c, o), was: pick(o, c) };
    },
    course: () => course().c, text, files: () => ({ edited: edited(), own: owns() }), voices(fn) { said = fn; },
  };
  function keptList(full) { return ls(keptIn, f => /^\d+\.json$/.test(f)).sort().reverse().map(f => { const k = JSON.parse(read(join(keptIn, f))); return full ? { id: f.slice(0, -5), ...k } : { id: f.slice(0, -5), key: k.key, name: k.name, jp: k.jp, ts: k.ts }; }); }
  function keepMine({ key, name, jp }, files) {
    const was = Object.fromEntries(Object.keys(files).map(f => [f, text(f)])), bases = {}; for (const f of Object.keys(files)) { const m = files[f] === base(f) ? null : merge(baseOf(f), files[f], base(f)); if (m) bases[f] = m.base; } swap(files, bases, 'restored');
    let n = Date.now(); while (existsSync(join(keptIn, n + '.json'))) n++; write1(join(keptIn, n + '.json'), JSON.stringify({ key, name, jp, ts: Date.now(), files: Object.fromEntries(Object.keys(files).map(f => [f, { was: was[f], then: files[f] }])) })); for (const k of keptList().slice(KEEP)) rmSync(join(keptIn, k.id + '.json'), { force: true });
  }
}
