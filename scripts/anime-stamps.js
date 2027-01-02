// Writes client/stamp-anime.js, the stamps people earn by finishing an episode, a season or a whole series, from the "@ stamp" line in each script.
// Run it after changing one: node scripts/anime-stamps.js
import { readFileSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { ANIME } from '../client/anime-list.js'; import { bare } from '../client/stamp-format.js'; import { parseStories } from '../client/story-text.js';
const read = f => parseStories(readFileSync(new URL('../client/anime/' + f, import.meta.url), 'utf8'));
export function stampsFrom() {
  const all = read('series.txt').series, out = ANIME.map(a => { const m = read(a.file).stories[0], s = all.find(x => x.id === a.series); return { id: 's:' + a.id, section: 'anime', group: s.en, ja: a.title, en: a.en, how: `Watch episode ${a.n} of ${s.en} to the end. Either ending counts`, story: m.about, from: '#/anime/' + a.id, earn: { when: 'scene', id: a.id }, design: m.stamp }; });
  // A series has a rare stamp for all of it, and each season has one when there's more than one season. They're listed from the first episode, with how many are planned,
  // and can't be earned before every planned episode is out. An introduction (episode 0) is extra, and isn't counted.
  const size = t => [...t].length, words = (ja, en) => ({ ...(size(ja) <= 14 && { top: ja }), ...(size(en) <= 22 && { bottom: en.toUpperCase() }) }), tidy = ja => bare(ja).replace(/\s/g, '');
  for (const s of all) {
    const eps = ANIME.filter(a => a.series === s.id && a.n > 0).sort((a, b) => a.n - b.n), seasons = s.seasons || [], planned = seasons.reduce((n, x) => n + x.count, 0); if (!eps.length || !planned) continue;
    const art = a => out.find(x => x.id === 's:' + a.id).design, pictures = (a, ...more) => [...art(a).parts.slice(0, 1).map(({ part, mood, text }) => ({ part, ...(mood && { mood }), ...(text && { text }) })), ...more], from = '#/library/anime/' + s.id; let first = 1;
    out.push({ id: 's:series:' + s.id, section: 'anime', group: s.en, ja: eps[0].showJa, en: s.en, how: `Watch every episode of ${s.en}, to the very last one`, story: 'The whole story, from the first episode to the last. The lights are up, and Mike is still clapping.', from, earn: { when: 'season', of: eps.filter(a => a.n <= planned).map(a => a.id), n: planned }, design: { shape: 'sun', border: 'single', ink: art(eps[0]).ink, finish: 'foil', parts: pictures(eps[0], { part: 'crown' }), ...words(tidy(eps[0].showJa), s.en) } });
    if (seasons.length > 1) for (const x of seasons) { const mine = eps.filter(a => a.n >= first && a.n < first + x.count); first += x.count; if (mine.length) out.push({ id: `s:season:${s.id}:${x.n}`, section: 'anime', group: s.en, ja: x.jp, en: x.en, how: `Watch every episode in season ${x.n} of ${s.en}`, story: `Season ${x.n}, all ${x.count} episodes of it.`, from, earn: { when: 'season', of: mine.map(a => a.id), n: x.count }, design: { shape: 'scallop', border: 'lace', ink: art(mine[0]).ink, finish: 'gold', parts: pictures(mine[0], { part: 'star' }), ...words(tidy(x.jp), `SEASON ${x.n}`) } }); }
  }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(new URL('../client/stamp-anime.js', import.meta.url), `// A stamp for each episode of the anime. Made by scripts/anime-stamps.js from the scripts in client/anime/, so change them there.\nexport const ANIME_STAMPS = [\n${stampsFrom().map(s => '  ' + JSON.stringify(s) + ',\n').join('')}];\n`);
