// The owner's own lesson edits. They live in the data folder, on top of the built-in course, so an update never overwrites them.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { loadContent } from './content.js';
import { compare, problems, readMoves, readRelease } from './course.js';

const KEEP = 20, hash = t => createHash('sha256').update(t).digest('hex').slice(0, 16);
const EDITABLE = /^(vocab-n[1-5](-\d+)?|kanji(-\d+)?|grammar(-\d+)?|ekimae|tokyo|journeys[\w-]*|pitch|moves)\.txt$/;
class Refused extends Error { constructor(status, msg, more) { super(msg); this.status = status; this.more = more; } }

export function createLessons(dataDir, official) {
  const mine = join(dataDir, 'lessons'), live = join(dataDir, 'lessons-live'), old = join(dataDir, 'lessons-history'), note = join(dataDir, 'lessons.json');
  const read = f => (existsSync(f) ? readFileSync(f, 'utf8') : null), edited = () => (existsSync(mine) ? readdirSync(mine).filter(f => EDITABLE.test(f)) : []);
  const bases = () => JSON.parse(read(note) || '{}'), setBase = (f, v) => { const b = bases(); if (v) b[f] = v; else delete b[f]; writeFileSync(note, JSON.stringify(b)); };
  const text = f => read(join(mine, f)) ?? read(join(official, f)) ?? '';
  // Builds a complete course folder: the built-in files, then the owner's, then any being tried out.
  function build(dir, extra = {}) {
    rmSync(dir, { recursive: true, force: true }); cpSync(official, dir, { recursive: true });
    for (const f of edited()) writeFileSync(join(dir, f), read(join(mine, f))); for (const [f, t] of Object.entries(extra)) writeFileSync(join(dir, f), t); return dir;
  }
  const dir = () => (edited().length ? build(live) : official);
  function check(extra) {
    const d = build(join(dataDir, 'lessons-try'), extra);
    try {
      let c, moves; try { moves = readMoves(d); c = loadContent(dataDir, d); } catch (e) { return { errors: [e.message], lost: [] }; }
      return { errors: problems(c, moves).slice(0, 12), lost: compare(c, readRelease(d).lock, moves).lost };
    } finally { rmSync(d, { recursive: true, force: true }); }
  }
  const known = f => { if (!EDITABLE.test(f) || (!existsSync(join(official, f)) && f !== 'moves.txt')) throw new Refused(404, 'No such lesson file.'); };
  const past = f => (existsSync(old) ? readdirSync(old).filter(x => x.startsWith(f + '.')).sort() : []);
  function put(f, t) {
    mkdirSync(mine, { recursive: true }); mkdirSync(old, { recursive: true });
    writeFileSync(join(old, `${f}.${String(Date.now()).padStart(15, '0')}`), text(f)); for (const x of past(f).slice(0, -KEEP)) rmSync(join(old, x));
    const base = read(join(official, f)) ?? ''; if (t === base) { rmSync(join(mine, f), { force: true }); setBase(f, null); return; }
    writeFileSync(join(mine, f + '.new'), t); renameSync(join(mine, f + '.new'), join(mine, f)); if (!bases()[f]) setBase(f, hash(base));
  }
  return {
    dir,
    original: () => official, // the course without the owner's changes to it
    list() {
      const b = bases(), own = new Set(edited());
      return [...new Set([...readdirSync(official), 'moves.txt'])].filter(f => EDITABLE.test(f)).sort((x, y) => x.localeCompare(y, 'en', { numeric: true })).map(f => ({ file: f, edited: own.has(f), updated: own.has(f) && !!b[f] && b[f] !== hash(read(join(official, f)) ?? '') }));
    },
    get(f) { known(f); const t = text(f); return { file: f, text: t, hash: hash(t), edited: edited().includes(f), undo: past(f).length }; },
    // "keep" writes the moves.txt lines that carry learners' progress across.
    save(f, t, from, keep) {
      known(f); if (from !== hash(text(f))) throw new Refused(409, 'This file changed while you were editing. Copy your text, then open the file again.');
      t = t.replace(/\r\n?/g, '\n'); if (t && !t.endsWith('\n')) t += '\n'; const extra = { [f]: t }; let r = check(extra);
      if (r.errors.length) throw new Refused(422, 'This can\'t be saved yet.', { errors: r.errors });
      if (r.lost.length && !keep) throw new Refused(422, 'Some learners\' progress needs a new home.', { lost: r.lost.slice(0, 40), count: r.lost.length });
      if (r.lost.length) {
        const m = extra['moves.txt'] ?? text('moves.txt'); extra['moves.txt'] = m + (m && !m.endsWith('\n') ? '\n' : '') + r.lost.map(x => `${x.id} -> ${x.guess || '-'}\n`).join('');
        r = check(extra); if (r.errors.length || r.lost.length) throw new Refused(422, 'This can\'t be saved yet.', { errors: r.errors.length ? r.errors : ['Some progress still has nowhere to go. Add those lines to moves.txt yourself.'] });
      }
      for (const [k, v] of Object.entries(extra)) put(k, v); return this.get(f);
    },
    undo(f) { known(f); const x = past(f).at(-1); if (!x) throw new Refused(404, 'There\'s nothing to undo.'); return this.swap(f, read(join(old, x)), () => rmSync(join(old, x))); },
    reset(f) { known(f); return this.swap(f, read(join(official, f)) ?? ''); },
    swap(f, t, after) {
      const r = check({ [f]: t }); if (r.errors.length || r.lost.length) throw new Refused(422, 'Going back would break something that was changed later.', { errors: r.errors, lost: r.lost.slice(0, 40), count: r.lost.length });
      put(f, t); if (after) { after(); rmSync(join(old, past(f).at(-1))); } return this.get(f);
    },
  };
}
