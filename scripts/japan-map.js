// Makes client/japan-map.js, the map of Japan, from open data. It isn't needed to run Kakueki, only to make the map again.
//   node scripts/japan-map.js <N03-20260101_prefecture> <ne_10m_lakes> client/japan-map.js     (paths without .shp)
// The files are only ever read as numbers and short names. docs/GEOGRAPHY.md says where they come from, and under which licenses.
import { closeSync, fstatSync, openSync, readFileSync, readSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { FRAMES } from '../client/japan-sheet.js';

const RAD = Math.PI / 180;
// Islands smaller than this many square kilometres are left out, unless they're in KEEP.
const LEAST = 14, KEEP = [[127.3, 26.37], [123.0, 24.45], [142.19, 27.09], [142.16, 26.65], [139.5, 34.37], [139.28, 34.38], [139.15, 34.2], [139.6, 33.88], [128.43, 27.03], [130.43, 30.84]];

const names = f => { const b = readFileSync(f + '.dbf'), n = b.readUInt32LE(4), at = b.readUInt16LE(8), row = b.readUInt16LE(10), cols = []; let o = 32, p = 1; for (; b[o] !== 13; o += 32) { cols.push([b.toString('latin1', o, o + 11).replace(/\0.*/, ''), p, b[o + 16]]); p += b[o + 16]; } return { n, get: (i, k) => { const c = cols.find(c => c[0] === k), s = at + i * row + c[1]; return b.toString('utf8', s, s + c[2]).trim(); } }; };
// Every part of every shape, one at a time: f(row number, Float64Array of lon, lat…).
function parts(file, f) {
  const fd = openSync(file + '.shp', 'r'), size = fstatSync(fd).size, head = Buffer.alloc(8);
  for (let at = 100, i = 0; at < size; i++) {
    readSync(fd, head, 0, 8, at); const len = head.readInt32BE(4) * 2, b = Buffer.alloc(len); readSync(fd, b, 0, len, at + 8); at += 8 + len; if (b.readInt32LE(0) === 0) continue;
    const np = b.readInt32LE(36), n = b.readInt32LE(40), from = 44 + np * 4;
    for (let p = 0; p < np; p++) { const a = b.readInt32LE(44 + p * 4), z = p + 1 < np ? b.readInt32LE(48 + p * 4) : n, out = new Float64Array((z - a) * 2); for (let k = 0; k < out.length; k++) out[k] = b.readDoubleLE(from + a * 16 + k * 8); f(i, out); }
  }
  closeSync(fd);
}
const km2 = c => { let a = 0; for (let i = 0; i < c.length - 2; i += 2) a += c[i] * c[i + 3] - c[i + 2] * c[i + 1]; return a / 2 * 111.3 * 110.95 * Math.cos(c[1] * RAD); }; // below zero runs anticlockwise; in a shapefile those are holes
// Visvalingam: takes away the point that matters least, again and again, until every one left matters. Ends stay put.
export function simplify(pts, least, min = 2) {
  const n = pts.length; if (n <= min) return pts; const prev = pts.map((_, i) => i - 1), next = pts.map((_, i) => i + 1), area = new Float64Array(n).fill(Infinity), heap = [];
  const tri = i => { const [a, b, c] = [pts[prev[i]], pts[i], pts[next[i]]]; return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2; };
  const push = (v, i) => { let k = heap.push([v, i]) - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let k = 0;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[k][0] <= heap[c][0]) break; [heap[k], heap[c]] = [heap[c], heap[k]]; k = c; } } return top; };
  for (let i = 1; i < n - 1; i++) push(area[i] = tri(i), i); let left = n; const gone = new Uint8Array(n);
  while (heap.length && left > min) { const [v, i] = pop(); if (gone[i] || v !== area[i]) continue; if (v > least) break; gone[i] = 1; left--; const a = prev[i], b = next[i]; next[a] = b; prev[b] = a; for (const j of [a, b]) if (j > 0 && j < n - 1) push(area[j] = Math.max(v, tri(j)), j); }
  return pts.filter((_, i) => !gone[i]);
}

export function build(prefFile, lakeFile, riverFile) {
  // 1. Every piece of land worth drawing, with its corners snapped to about 10 m so that neighbours share them.
  const rows = names(prefFile), rings = [];
  parts(prefFile, (i, c) => {
    const size = km2(c); if (size > -.5 && size < .5) return; const inside = KEEP.some(([x, y]) => { let odd = false; for (let k = 0, j = c.length - 2; k < c.length; j = k, k += 2) if ((c[k + 1] > y) !== (c[j + 1] > y) && x < (c[j] - c[k]) * (y - c[k + 1]) / (c[j + 1] - c[k + 1]) + c[k]) odd = !odd; return odd; });
    const pts = []; let was; for (let k = 0; k < c.length; k += 2) { const q = Math.round((c[k] - 122) * 1e4) * 4194304 + Math.round((c[k + 1] - 20) * 1e4); if (q !== was) pts.push(was = q); }
    rings.push({ pref: +rows.get(i, 'N03_007').slice(0, 2), size: Math.abs(size), hole: size > 0, keep: inside, pts });
  });
  const lonlat = q => [Math.floor(q / 4194304) / 1e4 + 122, q % 4194304 / 1e4 + 20];
  // 2. Which prefecture is on the other side of each edge.
  const owner = new Map(), edge = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`); const big = rings.filter(r => r.size > 1);
  for (const r of big) for (let i = 0; i < r.pts.length - 1; i++) { const k = edge(r.pts[i], r.pts[i + 1]), o = owner.get(k); if (o === undefined) owner.set(k, r.pref); else if (o !== r.pref) owner.set(k, Math.min(o % 100, r.pref) * 100 + Math.max(o % 100, r.pref)); }
  const arcs = [], known = new Map(), prefs = new Map(), skipped = [];
  for (const r of big) {
    const other = i => { const o = owner.get(edge(r.pts[i], r.pts[i + 1])); return o < 100 ? 0 : o % 100 === r.pref ? Math.floor(o / 100) : o % 100; }, n = r.pts.length - 1, [lon, lat] = lonlat(r.pts[0]), touches = r.pts.slice(0, -1).some((_, i) => other(i)), frame = FRAMES.find(f => f.has(lon, lat));
    if (r.hole) continue; // a hole is only ever another prefecture's land, or a lake drawn later
    if (!frame || (!touches && r.size < LEAST && !r.keep)) { skipped.push([r.pref, +lon.toFixed(2), +lat.toFixed(2), Math.round(r.size)]); continue; }
    const cuts = []; for (let i = 0; i < n; i++) if (other(i) !== other((i + n - 1) % n)) cuts.push(i);
    if (!cuts.length) cuts.push(r.pts.indexOf(Math.min(...[r.pts.reduce((a, b) => (b < a ? b : a))])));
    const line = []; for (let c = 0; c < cuts.length; c++) {
      const a = cuts[c], z = cuts.length === 1 ? a + n : cuts[c + 1] ?? cuts[0] + n, raw = []; for (let i = a; i <= z; i++) raw.push(r.pts[i % n]);
      const nb = other(a % n), flip = raw[0] === raw.at(-1) ? raw[1] > raw.at(-2) : raw[0] > raw.at(-1), way = flip ? raw.reverse() : raw, key = `${way[0]},${way.at(-1)},${nb ? [r.pref, nb].sort((x, y) => x - y) : 'sea'},${way.length}`;
      let id = known.get(key); if (id === undefined) { id = arcs.length; known.set(key, id); arcs.push({ nb: nb ? [Math.min(r.pref, nb), Math.max(r.pref, nb)] : null, pts: way.map(q => frame.to(...lonlat(q))), loop: way[0] === way.at(-1) }); } line.push(flip ? ~id : id);
    }
    const p = prefs.get(r.pref) || prefs.set(r.pref, []).get(r.pref); p.push({ line, frame: frame.id, size: r.size });
  }
  // 3. Fewer points, then whole tenths. The ends of a shared border are the same for both sides because the line is kept once.
  const round = p => p.map(v => Math.round(v * 10)), tidy = (pts, least, min) => simplify(pts, least, min).map(round).filter((p, i, a) => !i || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]);
  for (const a of arcs) a.out = tidy(a.pts, a.nb ? .45 : .26, a.loop ? 7 : 2);
  // Borders that shrank to a dot are dropped, and the rest are numbered again.
  const kept = arcs.filter(a => a.out.length > 1), num = new Map(kept.map((a, i) => [a, i])), lines = r => r.line.filter(a => num.has(arcs[a < 0 ? ~a : a])).map(a => (a < 0 ? ~num.get(arcs[~a]) : num.get(arcs[a])));
  const land = [...prefs].sort((a, b) => a[0] - b[0]).map(([p, rs]) => { const list = rs.sort((a, b) => b.size - a.size).map(r => ({ frame: r.frame, line: lines(r) })).filter(r => r.line.length); return { p, rings: list, at: middle(outline(kept, list[0].line)) }; });
  // 4. Lake Biwa. The other lakes and the rivers are drawn by hand in client/japan-water.js.
  const db = names(lakeFile), to = FRAMES[0].to; let biwa; parts(lakeFile, (i, c) => { if (c[0] > 135.5 && c[0] < 136.5 && c[1] > 34.8 && c[1] < 35.7) { const pts = []; for (let k = 0; k < c.length; k += 2) pts.push(to(c[k], c[k + 1])); biwa = tidy(pts, .12, 6); } });
  return { arcs: kept, land, biwa, skipped };
}
const outline = (arcs, line) => line.flatMap(a => (a < 0 ? [...arcs[~a].out].reverse() : arcs[a].out).slice(1));
// The spot with the most room around it, for a name.
function middle(p) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, best = [0, 0, -1]; for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const room = (x, y) => { let odd = false, d = Infinity; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, ay] = p[i], [bx, by] = p[j]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) odd = !odd; const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1))); d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay))); } return odd ? d : -d; };
  for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) { const x = x0 + (x1 - x0) * i / 40, y = y0 + (y1 - y0) * j / 40, d = room(x, y); if (d > best[2]) best = [Math.round(x), Math.round(y), Math.round(d)]; }
  return best;
}
// Each line is its first point, then the steps from one point to the next, all in tenths.
const pack = pts => pts.map((p, i) => (i ? [p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]] : p).join(',')).join(' ');
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [pref, lakes, out] = process.argv.slice(2), m = build(pref, lakes);
  writeFileSync(out, `// The shapes of Japan. Made by scripts/japan-map.js, so change that rather than this.
// From "National Land Numerical Information (Administrative Areas, 2026)" by MLIT, Japan, CC BY 4.0, simplified for Kakueki. Lake Biwa is from Natural Earth, public domain. CC BY-SA 4.0 as part of Kakueki.
// ARCS: [the two prefectures on either side, or 0 for the coast, the line]. A border is kept once, so neighbours always fit. Numbers are tenths of a unit on the sheet in japan-sheet.js.
export const ARCS = [\n${m.arcs.map(a => `[${a.nb ? `[${a.nb}]` : 0},'${pack(a.out)}']`).join(',\n')}\n];
// LAND: each prefecture by its official number: where its name goes [x, y, room around it], then its pieces, biggest first. A piece is a list of lines; ~n runs backwards.
export const LAND = {\n${m.land.map(l => `${l.p}:{at:[${l.at}],in:${JSON.stringify(l.rings.map(r => r.frame[0]).join(''))},rings:${JSON.stringify(l.rings.map(r => r.line))}}`).join(',\n')}\n};
export const BIWA = '${pack(m.biwa)}';\n`);
  console.log(m.arcs.length, 'lines,', m.arcs.reduce((n, a) => n + a.out.length, 0), 'points,', m.land.length, 'prefectures. Left out, in km²:', m.skipped.filter(s => s[3] >= 10).map(s => s.join('/')).join(' '));
}
