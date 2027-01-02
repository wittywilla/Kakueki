// Reads content/places.txt: the prefectures, cities, seas and mountains for the geography games. docs/GEOGRAPHY.md explains the format.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hasKanji, segments } from '../client/text.js';

export const TYPES = ['region', 'pref', 'city', 'sea', 'strait', 'bay', 'river', 'lake', 'mountain', 'plain', 'island', 'peninsula', 'climate'];
const FLAGS = ['capital', 'quiet', 'range', 'big'];
// Gives back { places, sources }. sources: what each clue was checked against, which the app itself has no use for.
export function parsePlaces(text) {
  const places = [], sources = new Map(), ids = new Set(); let p;
  text.split('\n').forEach((raw, i) => {
    const l = raw.trim(), bad = why => { throw new Error(`places.txt line ${i + 1}: ${why}`); }; if (!l || l.startsWith('//') || l.startsWith('#')) return;
    if (l.startsWith('@ ')) {
      const [id, type, word, kana, en, where, at, extra = '', ...more] = l.slice(2).split('|').map(s => s.trim()); if (!at || more.length) bad('a place should read "@ id | type | name | reading | English | where | longitude,latitude | extra"');
      if (!/^[a-z][a-z0-9-]*$/.test(id)) bad(`"${id}" isn't an id`); if (ids.has(id)) bad(`${id} appears twice`); ids.add(id); if (!TYPES.includes(type)) bad(`there's no type "${type}"`); if (!/^[ぁ-ゖー]+$/.test(kana)) bad('the reading has to be in hiragana');
      const [lon, lat] = at.split(',').map(Number); if (!(lon > 122 && lon < 154 && lat > 20 && lat < 46)) bad('that isn\'t in Japan'); const prefs = where === 'all' ? [] : where.split(',').map(Number); if (prefs.some(n => !Number.isInteger(n) || n < 1 || n > 47)) bad('a prefecture is a number from 1 to 47');
      p = { id: 'pl:' + id, kind: 'place', level: 'GEO', type, word, kana, en, in: prefs, at: [lon, lat], clues: [] };
      for (const x of extra.split(' ').filter(Boolean)) { const [k, v] = x.split('='); if (v) p[k] = k === 'capital' ? 'pl:' + v : v; else if (FLAGS.includes(k)) p[k] = true; else bad(`"${x}" means nothing here`); } places.push(p); return;
    }
    if (!p) bad('start with a place, "@ …"');
    if (l.startsWith('- ')) {
      const c = l.slice(2).split('|').map(s => s.trim()); if (c.length !== 4 || c.some(x => !x)) bad('a clue should read "- easy Japanese | Japanese | English | source"');
      for (const ja of c.slice(0, 2)) { const s = segments(ja).find(s => !s.r && hasKanji(s.t)); if (s) bad(`"${s.t.trim()}" has a kanji with no reading`); } p.clues.push(c.slice(0, 3)); sources.set(`${p.id} ${p.clues.length}`, c[3]);
    } else if (l.startsWith('~ ')) { if (p.note) bad(`${p.word} has two notes`); p.note = l.slice(2).trim(); } else bad('a line should start with "@ ", "- " or "~ "');
  });
  for (const x of places) if (typeof x.capital === 'string' && !ids.has(x.capital.slice(3))) throw new Error(`places.txt: ${x.word} has a capital that isn't there`);
  return { places, sources };
}
export function parsePitch(text) { const m = new Map(); for (const l of text.split('\n')) { if (!l || l.startsWith('#')) continue; const [word, kana, a, by] = l.split('|'); m.set(word, { kana, accents: a.split(',').map(Number), by }); } return m; }
// A copy of the course from before the geography games has neither file, and that's fine.
export function loadPlaces(dir) {
  const f = join(dir, 'places.txt'), g = join(dir, 'places-pitch.txt'); if (!existsSync(f)) return []; const { places } = parsePlaces(readFileSync(f, 'utf8')), pitch = existsSync(g) ? parsePitch(readFileSync(g, 'utf8')) : new Map();
  for (const p of places) { const a = pitch.get(p.word); if (a) p.accent = a.accents[0]; } return places;
}
