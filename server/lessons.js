// The owner's lessons. Changes to the built-in course and whole lessons of their own both live in the data folder, so an update never overwrites them.
// lessons/ holds changed copies of built-in files. lessons-own/ holds one file for each of the owner's own lessons (server/own.js).
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { loadContent } from './content.js';
import { allIds, compare, parseMoves, problems, readMoves, readRelease } from './course.js';
import { ROOMS, isOwn, sections } from './own.js';

const KEEP = 20, MOVES = 'moves.txt', hash = t => createHash('sha256').update(t).digest('hex').slice(0, 16);
const EDITABLE = /^(vocab-n[1-5](-\d+)?|examples-n[1-5](-\d+)?|kanji(-\d+)?|grammar(-\d+)?|ekimae|tokyo|journeys[\w-]*|talks-[\w-]+|radio[\w-]*|news-n[\w-]*|briefs-n[1-5]|talk-people|talk-words|news-words|brief-words|pitch|moves)\.txt$/;
class Refused extends Error { constructor(status, msg, more) { super(msg); this.status = status; this.more = more; } }
const lined = s => s + (s && !s.endsWith('\n') ? '\n' : '');

export function createLessons(dataDir, official) {
  const mine = join(dataDir, 'lessons'), owned = join(dataDir, 'lessons-own'), live = join(dataDir, 'lessons-live'), old = join(dataDir, 'lessons-history'), note = join(dataDir, 'lessons.json');
  const read = f => (existsSync(f) ? readFileSync(f, 'utf8') : null), ls = (d, ok) => (existsSync(d) ? readdirSync(d).filter(ok) : []), edited = () => ls(mine, f => EDITABLE.test(f)), owns = () => ls(owned, isOwn).sort();
  const bases = () => JSON.parse(read(note) || '{}'), setBase = (f, v) => { const b = bases(); if (v) b[f] = v; else delete b[f]; writeFileSync(note, JSON.stringify(b)); };
  const home = f => join(isOwn(f) ? owned : mine, f), base = f => (isOwn(f) ? '' : read(join(official, f)) ?? ''), text = f => read(home(f)) ?? base(f);
  // Every word and grammar point in a folder, found without loading the course.
  const idsIn = d => { const ids = new Set(); let level; for (const f of ls(d, f => /^(vocab-n\d|grammar).*\.txt$/.test(f))) for (const l of read(join(d, f)).split('\n')) { if (f[0] === 'v') { const p = l.split('|'); if (l[0] !== '#' && p.length > 1) ids.add(`v:${p[0]}:${p[1]}`); } else if (l.startsWith('# ')) level = l.slice(2).trim(); else if (l.startsWith('@ ')) ids.add(`g:${level}:${l.slice(2).split('|')[0]}`); } return ids; };
  const ownIds = d => { const ids = new Set(); for (const f of ls(join(d, 'own'), isOwn)) try { const s = sections(read(join(d, 'own', f))), level = s.lesson.map(l => l.split('|').map(x => x.trim())).find(p => p[0] === 'level')?.[1]; for (const l of s.words || []) if (l) ids.add('v:' + l.split('|').slice(0, 2).map(x => x.trim()).join(':')); for (const l of s.grammar || []) if (l[0] === '@') ids.add(`g:${level}:${l.slice(1).split('|')[0].trim()}`); } catch { /* left out of the course as well */ } return ids; };
  // Builds a complete course folder: the built-in files, then the owner's, then any being tried out. A text of null takes an own lesson away.
  function build(dir, extra = {}, renamed = read(join(owned, MOVES))) {
    rmSync(dir, { recursive: true, force: true }); cpSync(official, dir, { recursive: true }); mkdirSync(join(dir, 'own'), { recursive: true }); const at = f => join(dir, isOwn(f) ? 'own' : '', f);
    for (const f of [...edited(), ...owns()]) writeFileSync(at(f), read(home(f))); for (const [f, t] of Object.entries(extra)) if (t === '' && isOwn(f)) rmSync(at(f), { force: true }); else writeFileSync(at(f), t);
    // Renames inside own lessons go last, and only those that still make sense, so an update to the course can never clash with them.
    if (renamed) { const ids = new Set([...idsIn(dir), ...ownIds(dir)]), m = read(join(dir, MOVES)) ?? '', had = parseMoves(m), keep = [...parseMoves(renamed)].filter(([a, b]) => !ids.has(a) && !had.has(a) && ids.has(b)); if (keep.length) writeFileSync(join(dir, MOVES), lined(m) + keep.map(([a, b]) => `${a} -> ${b}\n`).join('')); }
    return dir;
  }
  const dir = () => (edited().length || owns().length ? build(live) : official);
  // What the course holds right now, remembered until a file changes.
  let now = null; const stamp = () => [official, mine, owned].flatMap(d => ls(d, f => f.endsWith('.txt')).map(f => { const s = statSync(join(d, f)); return f + s.mtimeMs + s.size; })).join();
  function current() { const s = stamp(); if (now?.s !== s) try { now = { s, ids: new Set(allIds(loadContent(dataDir, dir()))) }; } catch { now = { s, ids: new Set() }; } return now.ids; }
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
  const past = f => ls(old, x => x.startsWith(f + '.')).sort();
  function write(f, t) { const at = home(f); mkdirSync(join(at, '..'), { recursive: true }); writeFileSync(at + '.new', t); renameSync(at + '.new', at); }
  function put(f, t) {
    mkdirSync(old, { recursive: true }); let n = Date.now(); while (existsSync(join(old, `${f}.${String(n).padStart(15, '0')}`))) n++;
    writeFileSync(join(old, `${f}.${String(n).padStart(15, '0')}`), text(f)); for (const x of past(f).slice(0, -KEEP)) rmSync(join(old, x));
    if (isOwn(f)) { if (t) write(f, t); else rmSync(home(f), { force: true }); return; }
    if (t === base(f)) { rmSync(home(f), { force: true }); setBase(f, null); return; } write(f, t); if (!bases()[f]) setBase(f, hash(base(f)));
  }
  // Takes out every line about something that's back in the course. What was moved on from it is sent back, if that's gone now.
  function heal(m, ids) { const back = []; const left = m.split('\n').filter(l => { const [a, b] = l.trim().split(' -> ').map(x => x?.trim()); if (!b || l.trim().startsWith('//') || !ids.has(a)) return true; if (b !== '-' && !ids.has(b)) back.push([b, a]); return false; }).join('\n'), taken = parseMoves(left); return lined(left) + back.filter(([b]) => !taken.has(b)).map(([b, a]) => `${b} -> ${a}\n`).join(''); }
  const clean = t => { t = String(t).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'); return t && !t.endsWith('\n') ? t + '\n' : t; };
  // Works out where every rename leaves saved progress, then tries the whole course once more. Nothing is written until it all fits.
  function settle(f, t, pairs, going) {
    const own = isOwn(f), extra = { [f]: t }, where = own ? read(join(owned, MOVES)) ?? '' : f === MOVES ? t : text(MOVES); let r = check(extra); if (r.errors.length && !(r.ids.size && r.errors.every(e => e.startsWith('moves.txt:')))) return { r, extra };
    let m = heal(where, r.ids); const had = parseMoves(m), aims = new Set(had.values()), add = pairs(r).filter(([a, b]) => !had.has(a) && (b !== '-' || r.lock?.has(a) || aims.has(a))); // a retired word only needs a line if it was released, or if something was moved to it
    m = lined(m) + add.map(([a, b]) => `${a} -> ${b}\n`).join(''); const changed = add.length > 0 || lined(where) !== m;
    if (changed && !own && f !== MOVES) extra[MOVES] = m; if (changed) r = check(extra, own ? m : undefined); if (going) r = { ...r, lost: r.lost.filter(x => r.lock?.has(x.id)) }; return { r, extra, renamed: own && changed ? m : null };
  }
  function commit({ r, extra, renamed }) { for (const [k, v] of Object.entries(extra)) put(k, v); if (renamed !== null) { mkdirSync(owned, { recursive: true }); writeFileSync(join(owned, MOVES + '.new'), renamed); renameSync(join(owned, MOVES + '.new'), join(owned, MOVES)); } now = { s: stamp(), ids: r.ids }; }
  return {
    dir,
    list() {
      const b = bases(), mineNow = new Set(edited());
      return [...new Set([...readdirSync(official), MOVES])].filter(f => EDITABLE.test(f)).sort((x, y) => x.localeCompare(y, 'en', { numeric: true })).map(f => ({ file: f, edited: mineNow.has(f), updated: mineNow.has(f) && !!b[f] && b[f] !== hash(base(f)) }));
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
      const s = settle(f, t, r => { lost = r.lost; if (!keep) return []; return r.lost.map(x => { const to = say.get(x.id); return [x.id, to && r.ids.has(to) ? to : say.has(x.id) ? '-' : x.guess || '-']; }); }, keep);
      if (s.r.errors.length) throw new Refused(422, 'This can\'t be saved yet.', { errors: s.r.errors });
      if (lost.length && !keep) throw new Refused(422, 'Some learners\' progress needs a new home.', { lost: lost.slice(0, 40), count: lost.length });
      if (s.r.lost.length) throw new Refused(422, 'This can\'t be saved yet.', { errors: ['Some progress still has nowhere to go. Add those lines to moves.txt yourself.'] });
      commit(s); return this.get(f);
    },
    undo(f) { known(f); const x = past(f).at(-1); if (!x) throw new Refused(404, 'There\'s nothing to undo.'); return this.swap(f, read(join(old, x)), () => rmSync(join(old, x))); },
    reset(f) { known(f); if (isOwn(f)) throw new Refused(404, 'This lesson is your own, so there\'s no original to go back to.'); return this.swap(f, base(f)); },
    swap(f, t, after) {
      const s = settle(f, t, r => r.lost.filter(x => x.guess && !r.lock.has(x.id)).map(x => [x.id, x.guess]), true), r = s.r; if (r.errors.length || r.lost.length) throw new Refused(422, 'Going back would break something that was changed later.', { errors: r.errors, lost: r.lost.slice(0, 40), count: r.lost.length });
      commit(s); if (after) { after(); rmSync(join(old, past(f).at(-1))); } return this.get(f);
    },
  };
}
