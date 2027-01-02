// Works out what's on the anime shelf: the series of each level from easiest to hardest, and what someone should watch next. It draws nothing.
import { ANIME } from './anime-list.js';
import { ORDER } from './anime-order.js';
import { isWatched, placeIn, stateOf, lastTouched, episodesOf, nextIn } from './watched.js';
export const LEVELS = ['NEW', 'N5', 'N4', 'N3', 'N2', 'N1'];
const bare = t => t.toLowerCase().replace(/[^a-z0-9]/g, ''), step = new Map(Object.entries(ORDER).flatMap(([level, all]) => all.map((t, i) => [bare(t), { level, step: i + 1, of: all.length }])));
// Where a series stands: { level, step, of }, or null for one that isn't in the plan, which goes last. Found by its name, or by its id.
export const standing = ep => step.get(bare(ep.show)) || step.get(bare(ep.series)) || null;
// Four plain words for how hard it is among the series of its level.
export const hardness = at => (at ? ['easy', 'medium', 'tricky', 'hard'][Math.min(3, Math.floor((at.step - 1) / at.of * 4))] : null);
// { id, level, eps, at }. A series with an episode for another level, such as an introduction for newcomers, is listed there too, after the ones made for it.
let made = null; export function seriesIn(level, list = ANIME) {
  if (made?.list !== list) { const by = new Map(); for (const a of list) (by.get(a.series) || by.set(a.series, []).get(a.series)).push(a); made = { list, all: [...by].map(([id, eps]) => { const at = standing(eps[0]); eps.sort((a, b) => a.n - b.n); return { id, eps, at, level: at?.level || eps.at(-1).level }; }) }; }
  return made.all.filter(s => s.level === level || s.eps.some(a => a.level === level)).sort((a, b) => (a.level !== level) - (b.level !== level) || (a.at?.step ?? 99) - (b.at?.step ?? 99));
}
export const everySeries = list => LEVELS.flatMap(l => seriesIn(l, list).filter(s => s.level === l));
export const seriesOf = (id, list) => everySeries(list).find(s => s.id === id) || null;
// 'new', 'part' or 'watched', for a whole series.
export const seriesState = s => (s.eps.every(a => isWatched(a.id)) ? 'watched' : s.eps.some(a => stateOf(a.id) !== 'new') ? 'part' : 'new');
const firstNew = s => s.eps.find(a => !isWatched(a.id)) || null;
// What to play in one series: the newest place someone stopped, then the first episode they haven't watched.
export function nextOf(s) { const open = s.eps.filter(a => placeIn(a.id)).sort((a, b) => lastTouched(b.id) - lastTouched(a.id))[0]; return open ? { a: open, why: 'continue' } : firstNew(s) ? { a: firstNew(s), why: s.eps.some(a => isWatched(a.id)) ? 'nextep' : 'play' } : { a: s.eps[0], why: 'again' }; }
// The series after this one, at the same level, that still has something to watch.
export function seriesAfter(s, list) { const all = seriesIn(s.level, list), i = all.findIndex(x => x.id === s.id); return [...all.slice(i + 1), ...all.slice(0, i)].find(x => x.level === s.level && firstNew(x)) || null; }
// The one big card at the top. start: the level to begin at when nothing has been watched. Gives { a, why }, or null when there's nothing left.
export function upNext(start, list = ANIME) {
  const touched = list.filter(a => lastTouched(a.id) || isWatched(a.id)).sort((a, b) => lastTouched(b.id) - lastTouched(a.id) || b.n - a.n);
  for (const a of touched) { if (placeIn(a.id)) return { a, why: 'continue' }; const n = nextIn(a, list); if (n) return { a: n, why: 'nextep' }; }
  if (touched.length) { const s = seriesAfter(seriesOf(touched[0].series, list), list); if (s) return { a: firstNew(s), why: 'nextseries' }; }
  for (const l of [...LEVELS.slice(Math.max(0, LEVELS.indexOf(start))), ...LEVELS]) { const a = seriesIn(l, list).flatMap(s => s.eps.filter(a => a.level === l)).find(a => !isWatched(a.id)); if (a) return { a, why: touched.length ? 'nextseries' : 'starthere' }; }
  return null;
}
