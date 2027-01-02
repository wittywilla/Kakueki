// Makes client/japan-water.js, the rivers and lakes on the map of Japan, from open data. It isn't needed to run Kakueki.
//   node scripts/japan-water.js <folder with riverl_jpn and inwatera_jpn> client/japan-water.js
// The files are only ever read as numbers and short names. docs/GEOGRAPHY.md says where they come from, and under which license.
import { writeFileSync } from 'node:fs';
import { FRAMES } from '../client/japan-sheet.js';
import { names, pack, parts, simplify } from './japan-map.js';

// Each river: the names its pieces have in the data, then places it's known to pass, from the spring to the sea. Most pieces have no name, so the line follows the water between those places.
const RIVERS = {
  ishikari: ['ISHIKARI', [142.95, 43.63], [142.77, 43.85], [142.37, 43.78], [142.05, 43.72], [141.92, 43.55], [141.7, 43.2], [141.485, 43.147], [141.375, 43.277]],
  teshio: ['TESHIO', [142.88, 44.05], [142.4, 44.18], [142.46, 44.36], [142.26, 44.73], [142.07, 44.81], [141.73, 44.88]],
  tokachi: ['TOKACHI', [142.87, 43.5], [142.84, 43.08], [143.2, 42.94], [143.455, 42.863], [143.664, 42.693]],
  kitakami: ['KITAKAMI', [141.2, 40.0], [141.15, 39.7], [141.12, 39.39], [141.13, 38.93], [141.25, 38.66], [141.292, 38.487], [141.46, 38.576]],
  mogami: ['MOGAMI', [140.1, 37.79], [140.11, 37.92], [140.04, 38.1], [140.28, 38.37], [140.38, 38.5], [140.25, 38.75], [139.81, 38.92]],
  abukuma: ['ABUKU', [140.05, 37.15], [140.21, 37.13], [140.4, 37.4], [140.48, 37.75], [140.78, 37.97], [140.92, 38.05]],
  tone: ['TONE', [139.1, 37.03], [139.04, 36.65], [139.06, 36.39], [139.4, 36.2], [139.7, 36.17], [140.05, 35.9], [140.5, 35.88], [140.84, 35.75]],
  shinano: ['SHINANO|CHIKUMA', [138.72, 35.93], [138.48, 36.25], [138.25, 36.4], [138.37, 36.85], [138.76, 37.13], [138.83, 37.45], [139.06, 37.94]],
  fuji: ['FUJI|KAMANASHI', [138.25, 35.88], [138.47, 35.6], [138.45, 35.394], [138.639, 35.115]],
  tenryu: ['TENRYU', [138.06, 36.05], [137.96, 35.83], [137.82, 35.5], [137.8, 35.1], [137.81, 34.9], [137.79, 34.65]],
  kiso: ['KISO', [137.782, 36.061], [137.727, 35.872], [137.69, 35.84], [137.6, 35.6], [137.5, 35.49], [137.1, 35.45], [136.94, 35.39], [136.794, 35.366], [136.738, 35.032]],
  yodo: ['YODO|UJI|SETA', [135.91, 34.97], [135.823, 34.882], [135.689, 34.885], [135.63, 34.81], [135.418, 34.681]],
  kino: ['KINO|YOSHINO', [136.08, 34.27], [135.93, 34.39], [135.697, 34.34], [135.4, 34.26], [135.14, 34.22]],
  gono: ['GONO|ENO K', [132.409, 34.774], [132.556, 34.675], [132.84, 34.807], [132.675, 34.887], [132.606, 35.053], [132.511, 35.004], [132.232, 35.008]],
  yoshino: ['YOSHINO', [133.17, 33.79], [133.5, 33.76], [133.77, 33.89], [133.8, 34.03], [134.1, 34.05], [134.6, 34.08]],
  shimanto: ['SHIMANTO|NIIDA', [133.08, 33.45], [132.971, 33.191], [132.794, 33.169], [132.802, 33.092], [132.993, 32.933]],
  chikugo: ['CHIKUGO', [131.1, 33.05], [130.932, 33.302], [130.649, 33.365], [130.523, 33.329], [130.351, 33.193], [130.332, 33.143]],
  kuma: ['KUMA', [131.01, 32.325], [130.72, 32.217], [130.564, 32.501]],
};
const LAKES = { saroma: [143.83, 44.14], kussharo: [144.34, 43.64], shikotsu: [141.33, 42.75], toya: [140.82, 42.62], towada: [140.86, 40.46], tazawa: [140.66, 39.72], inawashiro: [140.1, 37.47], kasumigaura: [140.4, 36.03], chuzenji: [139.46, 36.74], suwa: [138.08, 36.05], hamana: [137.58, 34.76], biwa: [136.08, 35.25], shinji: [132.95, 35.45], nakaumi: [133.2, 35.47] };

const [folder, out] = process.argv.slice(2), to = FRAMES[0].to, tenths = p => p.map(v => Math.round(v * 10)), tidy = (pts, least, min) => simplify(pts, least, min).map(tenths).filter((p, i, a) => !i || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]);
const km = (a, b) => Math.hypot((a[0] - b[0]) * 111.3 * Math.cos(a[1] * Math.PI / 180), (a[1] - b[1]) * 110.95);
// 1. Every bend of every river is a point, joined to the ones before and after it. Ends that nearly touch are joined too, at a cost.
const db = names(folder + '/riverl_jpn'), P = [], id = new Map(), next = [], grid = new Map(), cell = p => `${Math.round(p[0] * 50)},${Math.round(p[1] * 50)}`;
const point = p => { const k = p.map(v => v.toFixed(5)).join(); let i = id.get(k); if (i === undefined) { id.set(k, i = P.length); P.push(p); next.push([]); (grid.get(cell(p)) || grid.set(cell(p), []).get(cell(p))).push(i); } return i; }, ends = [];
parts(folder + '/riverl_jpn', (r, c) => { const name = db.get(r, 'nam').replace(/[^A-Z ].*/s, '').trim(); let was = -1; for (let i = 0; i < c.length; i += 2) { const k = point([c[i], c[i + 1]]); if (was >= 0 && was !== k) { const d = km(P[was], P[k]); next[was].push([k, d, name]); next[k].push([was, d, name]); } was = k; if (!i || i === c.length - 2) ends.push(k); } });
const close = (p, r, f) => { const n = Math.ceil(r / 1.6), [a, b] = cell(p).split(',').map(Number); for (let x = -n; x <= n; x++) for (let y = -n; y <= n; y++) for (const i of grid.get(`${a + x},${b + y}`) || []) { const d = km(p, P[i]); if (d <= r) f(i, d); } };
for (const e of ends) close(P[e], .6, (i, d) => { if (i !== e && !next[e].some(n => n[0] === i)) { next[e].push([i, d, '-']); next[i].push([e, d, '-']); } });
function path(a, b, own) { // the shortest way along the water; pieces with this river's own name are quicker, other rivers' are slower
  const far = new Map([[a, 0]]), from = new Map(), done = new Set(), heap = [[0, a]]; while (heap.length) { let m = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[m][0]) m = i; const [d, n] = heap[m]; heap[m] = heap.at(-1); heap.pop(); if (done.has(n)) continue; done.add(n); if (n === b) break; for (const [k, w, name] of next[n]) { const c = d + w * (own.test(name) ? .4 : name === '-' ? 6 : name === 'UNK' ? 1 : 2.5); if (c < (far.get(k) ?? Infinity)) { far.set(k, c); from.set(k, n); heap.push([c, k]); } } }
  if (!done.has(b)) return null; const r = [b]; while (r[0] !== a) r.unshift(from.get(r[0])); return r;
}
const rivers = {}; for (const [k, [own, ...via]] of Object.entries(RIVERS)) {
  const re = new RegExp(`^(${own})`), spots = via.map(p => { let best, least = Infinity; close(p, 12, (i, d) => { const c = d + (next[i].some(n => re.test(n[2])) ? 0 : next[i].some(n => n[2] === 'UNK') ? 1 : 4); if (c < least) { least = c; best = i; } }); if (best === undefined) throw new Error(`${k}: no river near ${p}`); return best; });
  let line = [spots[0]], gap = 0; for (let i = 1; i < spots.length; i++) { const p = path(spots[i - 1], spots[i], re); if (!p) { console.log(k, 'has no way from', via[i - 1], 'to', via[i]); gap++; continue; } line.push(...p.slice(1)); }
  for (let i = 0; i < line.length; i++) { const j = line.lastIndexOf(line[i]); if (j > i) line.splice(i, j - i); } // a place a little way up a side stream isn't worth a detour
  let long = 0; for (let i = 1; i < line.length; i++) long += km(P[line[i - 1]], P[line[i]]); rivers[k] = tidy(line.map(i => to(...P[i])), .22, 2); console.log(k.padEnd(10), Math.round(long) + ' km', line.length, '->', rivers[k].length, 'from', P[line[0]].map(v => v.toFixed(2)).join(), 'to', P[line.at(-1)].map(v => v.toFixed(2)).join(), 'off:', via.map((p, i) => km(p, P[spots[i]]).toFixed(1)).join(' '), gap ? 'GAP' : '');
}
// 2. The lakes: the piece of water around each one's middle.
const inside = (c, [x, y]) => { let odd = false; for (let k = 0, j = c.length - 2; k < c.length; j = k, k += 2) if ((c[k + 1] > y) !== (c[j + 1] > y) && x < (c[j] - c[k]) * (y - c[k + 1]) / (c[j + 1] - c[k + 1]) + c[k]) odd = !odd; return odd; };
const lakes = {}; const wet = names(folder + '/inwatera_jpn'); parts(folder + '/inwatera_jpn', (r, c) => { for (const [k, p] of Object.entries(LAKES)) if (inside(c, p)) { const pts = []; for (let i = 0; i < c.length; i += 2) pts.push(to(c[i], c[i + 1])); const t = tidy(pts, .08, 7); if (!lakes[k] || lakes[k].length < t.length) lakes[k] = t; console.log(k, wet.get(r, 'nam'), t.length); } });
for (const k of Object.keys(LAKES)) if (!lakes[k]) console.log('No lake at', k);
writeFileSync(out, `// The rivers and lakes on the map of Japan. Made by scripts/japan-water.js, so change that rather than this.
// From "Global Map Japan, version 2 (Inland Water)" by the Geospatial Information Authority of Japan, used under CC BY 4.0 and simplified for Kakueki. CC BY-SA 4.0 as part of Kakueki.
// Each line is its first point, then the steps from one point to the next, in tenths of a unit on the sheet in japan-sheet.js. Rivers run from the spring to the sea.
const RIVERS = {\n${Object.entries(rivers).map(([k, p]) => `${k}:'${pack(p)}'`).join(',\n')}\n};
const LAKES = {\n${Object.entries(lakes).map(([k, p]) => `${k}:'${pack(p)}'`).join(',\n')}\n};
const points = s => { let x = 0, y = 0; return s.split(' ').map(q => { const [a, b] = q.split(',').map(Number); return [(x += a) / 10, (y += b) / 10]; }); }, way = p => 'M' + p.map(q => q.join(' ')).join('L');
// at: halfway along, where its pin goes. pts: the line itself.
const half = p => { const d = p.map((q, i) => (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0)), all = d.reduce((a, b) => a + b, 0); let n = 0; return p[d.findIndex(v => (n += v) >= all / 2)]; };
export const RIVER = Object.fromEntries(Object.entries(RIVERS).map(([k, s]) => { const pts = points(s); return [k, { d: way(pts), at: half(pts), mouth: pts.at(-1), pts }]; }));
export const LAKE = Object.fromEntries(Object.entries(LAKES).map(([k, s]) => { const pts = points(s), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return [k, { d: way(pts) + 'Z', at: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], pts }]; }));
`);
