// Writes client/stamp-anime.js, the stamps people earn by finishing an episode, from the "@ stamp" line in each script.
// Run it after changing one: node scripts/anime-stamps.js
import { readFileSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { ANIME } from '../client/anime-list.js'; import { parseStories } from '../client/story-text.js';
const read = f => parseStories(readFileSync(new URL('../client/anime/' + f, import.meta.url), 'utf8'));
export function stampsFrom() {
  const all = read('series.txt').series, out = ANIME.map(a => { const m = read(a.file).stories[0], s = all.find(x => x.id === a.series); return { id: 's:' + a.id, section: 'anime', group: s.en, ja: a.title, en: a.en, how: `Finish episode ${a.n} of ${s.en}`, story: m.about, from: '#/anime/' + a.id, earn: { when: 'scene', id: a.id }, design: m.stamp }; });
  // A season's stamp is listed only once all of its episodes are there.
  for (const s of all) { let first = 1; for (const x of s.seasons || []) { const eps = ANIME.filter(a => a.series === s.id && a.n >= first && a.n < first + x.count); first += x.count; if (eps.length === x.count) out.push({ id: `s:${s.id}-${x.n}`, section: 'anime', group: s.en, ja: x.jp, en: x.en, how: `Finish season ${x.n} of ${s.en}`, from: '#/library/anime', earn: { when: 'all', of: eps.map(a => a.id) }, design: { ...read(eps.at(-1).file).stories[0].stamp, finish: 'gold' } }); } }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(new URL('../client/stamp-anime.js', import.meta.url), `// A stamp for each episode of the anime. Made by scripts/anime-stamps.js from the scripts in client/anime/, so change them there.\nexport const ANIME_STAMPS = [\n${stampsFrom().map(s => '  ' + JSON.stringify(s) + ',\n').join('')}];\n`);
