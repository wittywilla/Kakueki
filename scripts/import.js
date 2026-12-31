// Adds full JLPT word and kanji lists to data/imported.json.
//   node scripts/import.js vocab N4 path/to/n4.csv     CSV with a header: expression, reading, meaning
//   node scripts/import.js kanji path/to/kanji.json    davidluzgouveia/kanji-data format
import { readFileSync, writeFileSync, existsSync, mkdirSync, realpathSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = process.env.DATA_DIR || join(dirname(fileURLToPath(import.meta.url)), '..', 'data'), out = join(dir, 'imported.json');

export function csv(text) {
  const rows = [[]]; let cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows.at(-1).push(cell); return rows.filter(r => r.some(c => c.trim()));
}
export function vocabFrom(text, level) {
  const [head, ...rows] = csv(text), at = (...names) => head.findIndex(h => names.includes(h.trim().toLowerCase()));
  const w = at('expression', 'kanji', 'word'), k = at('reading', 'kana'), m = at('meaning', 'english', 'definition');
  if (w < 0 || k < 0 || m < 0) throw new Error(`Need columns expression, reading and meaning. Found: ${head.join(', ')}`);
  return rows.filter(r => (r[w] || r[k]) && r[m]).map(r => ({ level, word: (r[w] || r[k]).trim(), kana: (r[k] || r[w]).trim(), en: r[m].trim() }));
}
export function kanjiFrom(json) {
  return Object.entries(json).filter(([, v]) => v.jlpt_new && v.meanings?.length).map(([char, v]) => ({
    level: 'N' + v.jlpt_new, char, strokes: v.strokes, en: v.meanings.slice(0, 3).join(', ').toLowerCase(),
    on: (v.readings_on || []).slice(0, 3).map(s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96))),
    kun: [...new Set((v.readings_kun || []).map(s => s.split('.')[0].replace(/-/g, '')))].slice(0, 3),
  }));
}
// KanjiVG: one SVG per character, named by code point, with paths in stroke order and drawn in stroke direction.
export const strokesFrom = svg => [...svg.matchAll(/<path\b[^>]*?\bid="kvg:[^"]*-s(\d+)"[^>]*?\bd="([^"]+)"|<path\b[^>]*?\bd="([^"]+)"[^>]*?\bid="kvg:[^"]*-s(\d+)"/g)].map(m => [+(m[1] || m[4]), m[2] || m[3]]).sort((a, b) => a[0] - b[0]).map(m => m[1]);
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , kind, a, b] = process.argv;
  const data = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : { vocab: [], kanji: [], complete: {} };
  if (kind === 'vocab' && /^N[1-5]$/.test(a) && b) {
    const list = vocabFrom(readFileSync(b, 'utf8'), a);
    data.vocab = data.vocab.filter(v => v.level !== a).concat(list); (data.complete[a] ??= {}).vocab = true; console.log(`${list.length} words for ${a}`);
  } else if (kind === 'kanji' && a) {
    data.kanji = kanjiFrom(JSON.parse(readFileSync(a, 'utf8')));
    for (const k of data.kanji) (data.complete[k.level] ??= {}).kanji = true; console.log(`${data.kanji.length} kanji`);
  } else if (kind === 'strokes' && a) {
    const { loadContent } = await import('../server/content.js'), { pathPoints } = await import('../client/strokes.js'), strokes = {}, none = [];
    for (const i of loadContent(dir).items) if (['kana', 'kanji'].includes(i.kind) && [...i.char].length === 1) {
      const f = join(a, i.char.codePointAt(0).toString(16).padStart(5, '0') + '.svg'), list = existsSync(f) ? strokesFrom(readFileSync(f, 'utf8')) : [];
      if (list.length) { list.forEach(pathPoints); strokes[i.char] = list; } else none.push(i.char);
    }
    if (!Object.keys(strokes).length) { console.error('No KanjiVG files found in ' + a); process.exit(1); }
    mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'strokes.json'), JSON.stringify({ credit: { name: 'KanjiVG', by: 'Ulrich Apel', url: 'https://kanjivg.tagaini.net/', licence: 'CC BY-SA 3.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0/', changes: 'Stroke paths extracted from the SVG files' }, strokes }));
    console.log(`Strokes for ${Object.keys(strokes).length} characters.` + (none.length ? ` None for: ${none.join('')}` : '') + ' Restart the server to load them.'); process.exit(0);
  } else { console.error('Usage: node scripts/import.js vocab N4 file.csv | kanji kanji.json | strokes folder-of-svgs'); process.exit(1); }
  mkdirSync(dir, { recursive: true }); writeFileSync(out, JSON.stringify(data)); console.log('Saved. Restart the server to load it.');
}
