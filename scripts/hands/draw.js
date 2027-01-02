// Turns placed hands into line drawings. It looks at the model from the front, works out which part is nearest at every point, and follows the edges it finds: so what's in front always covers what's behind.
import { add, sub, dot, cross, unit, spin, coneAt, FINGERS, BONES } from './model.js';
const PX = +process.env.DRAFT || 14, U = 10; // points looked at, and drawing units, for each centimetre
const LIGHT = unit([-.45, .62, .64]);
const join = (a, b, k) => { if (!k) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const family = s => s.replace(/\d$/, '');

const boxAt = (p, o) => { const q = sub(p, o.c), d = [0, 1, 2].map(i => Math.abs(dot(q, o.axes[i])) - o.half[i] + o.round); return Math.hypot(...d.map(v => Math.max(v, 0))) + Math.min(Math.max(...d), 0) - o.round; };
// The distance from a point to everything on one line of sight, and which part is nearest.
const ORDER = Object.keys(BONES), slot = part => (part === 'palm' || part === 'arm' ? -1 : part === 'sleeve' ? -2 : ORDER.indexOf(family(part)) * 3 + +part.slice(-1) - 1), raw = new Float64Array(15), who = { hand: 0, part: '' };
const SPOTS = ORDER.flatMap(f => [1, 2, 3].map(n => f + n));
function near(p, hands, things) {
  let best = 1e9;
  for (const h of hands) {
    let palm = 1e9, sleeve = 1e9; raw.fill(1e9);
    for (const x of h.live) { let d = coneAt(p, x); if (x.cut) for (const [n, at, s] of x.cut) d = Math.max(d, s * (dot(p, n) - at)); const q = (x.slot ??= slot(x.part)); if (q === -2) sleeve = Math.min(sleeve, d); else if (q === -1) palm = join(palm, d, x.k); else raw[q] = d; }
    let d = palm, part = 'palm';
    for (let f = 0; f < 5; f++) { const a = raw[f * 3], b = raw[f * 3 + 1], c = raw[f * 3 + 2], m = Math.min(a, b, c); if (m > 1e8) continue; const all = join(join(join(palm, a, f === 4 ? .8 : .55), b, .2), c, .2); if (all < d - 1e-9) { d = all; part = m < palm ? SPOTS[f * 3 + (m === a ? 0 : m === b ? 1 : 2)] : 'palm'; } }
    if (sleeve < d) { d = sleeve; part = 'sleeve'; }
    if (d < best) { best = d; who.hand = h.i; who.part = part; }
  }
  for (const o of things) { const d = o.cone ? coneAt(p, o) : boxAt(p, o); if (d < best) { best = d; who.hand = -1 - o.i; who.part = 'thing'; } }
  return best;
}
const rot = (hand, cam) => { const D = v => spin(v, cam); return { ...hand, parts: hand.parts.map(x => ({ ...x, a: D(x.a), b: D(x.b), wide: x.wide && D(x.wide), cut: x.cut?.map(([n, d, s]) => [D(n), d, s]) })), joints: Object.fromEntries(Object.entries(hand.joints).map(([k, v]) => [k, Array.isArray(v[0]) ? v.map(D) : D(v)])), pads: Object.fromEntries(Object.entries(hand.pads).map(([k, v]) => [k, D(v)])), frames: Object.fromEntries(Object.entries(hand.frames).map(([k, v]) => [k, v.map(f => ({ dir: D(f.dir), pad: D(f.pad), side: D(f.side) }))])), x: D(hand.x), y: D(hand.y), z: D(hand.z), P: v => D(hand.P(v)) }; };

// Looks at the whole scene. Everything the drawing and the tests need is in what it gives back.
export function look({ hands, things = [], cam = [] }) {
  hands = hands.map((h, i) => ({ ...rot(h, cam), i })); things = things.map((o, i) => (o.cone ? { ...o, i, a: spin(o.a, cam), b: spin(o.b, cam) } : { ...o, i, c: spin(o.c, cam), axes: o.axes.map(a => spin(a, cam)) }));
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const grow = (p, q) => { x0 = Math.min(x0, p[0] - q); x1 = Math.max(x1, p[0] + q); y0 = Math.min(y0, p[1] - q); y1 = Math.max(y1, p[1] + q); };
  for (const h of hands) for (const x of h.parts) { grow(x.a, x.ra * (x.f || 1)); grow(x.b, x.rb * (x.f || 1)); } for (const o of things) if (o.cone) { grow(o.a, o.ra); grow(o.b, o.rb); } else grow(o.c, Math.hypot(...o.half));
  x0 -= .6; y0 -= .6; x1 += .6; y1 += .6; const w = Math.ceil((x1 - x0) * PX), ht = Math.ceil((y1 - y0) * PX), Z = new Float32Array(w * ht).fill(-1e9), W = new Array(w * ht).fill(null), N = new Array(w * ht).fill(null);
  const flat = (px, py, x) => { const ax = x.a[0], ay = x.a[1], bx = x.b[0] - ax, by = x.b[1] - ay, t = Math.min(1, Math.max(0, ((px - ax) * bx + (py - ay) * by) / (bx * bx + by * by || 1))); const qx = px - ax - bx * t, qy = py - ay - by * t, m = Math.max(x.ra, x.rb) * (x.f || 1) + .9; return qx * qx + qy * qy < m * m; };
  for (let j = 0; j < ht; j++) for (let i = 0; i < w; i++) {
    const x = x0 + (i + .5) / PX, y = y1 - (j + .5) / PX, hs = []; let top = -1e9, low = 1e9;
    for (const h of hands) { const live = h.parts.filter(q => flat(x, y, q)); if (live.length) { hs.push({ i: h.i, live }); for (const q of live) { const m = q.f || 1; top = Math.max(top, q.a[2] + q.ra * m, q.b[2] + q.rb * m); low = Math.min(low, q.a[2] - q.ra * m, q.b[2] - q.rb * m); } } }
    const ts = things.filter(o => (o.cone ? flat(x, y, o) : Math.hypot(x - o.c[0], y - o.c[1]) < Math.hypot(...o.half) + .5)); for (const o of ts) { const s = o.cone ? Math.max(o.ra, o.rb) : Math.hypot(...o.half), zs = o.cone ? [o.a[2], o.b[2]] : [o.c[2]]; top = Math.max(top, ...zs.map(z => z + s)); low = Math.min(low, ...zs.map(z => z - s)); }
    if (!hs.length && !ts.length) continue; let z = top + .5; low -= .5;
    for (let n = 0; n < 160 && z > low; n++) { const d = near([x, y, z], hs, ts); if (d < .006) { const k = j * w + i, e = .03; Z[k] = z; W[k] = { hand: who.hand, part: who.part }; N[k] = unit([near([x + e, y, z], hs, ts) - near([x - e, y, z], hs, ts), near([x, y + e, z], hs, ts) - near([x, y - e, z], hs, ts), near([x, y, z + e], hs, ts) - near([x, y, z - e], hs, ts)]); break; } z -= Math.max(d * .9, .006); }
  }
  return { hands, things, w, h: ht, Z, W, N, x0, y1 };
}

// ---- following edges ----
const blur = (m, w, h, s) => { const r = Math.ceil(s * 2.5), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))), t = k.reduce((a, b) => a + b); let a = m; for (const [dx, dy] of [[1, 0], [0, 1]]) { const b = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let v = 0; for (let q = -r; q <= r; q++) { const x = i + dx * q, y = j + dy * q; if (x >= 0 && y >= 0 && x < w && y < h) v += a[y * w + x] * k[q + r]; } b[j * w + i] = v / t; } a = b; } return a; };
// The line round an area, as closed loops of points.
function round(mask, w, h, soft = 1.1) {
  const f = blur(mask, w, h, soft), at = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : f[j * w + i]), next = new Map(), pt = new Map(), key = (i, j, v) => `${i},${j},${v}`;
  const cut = (i, j, v) => { const a = at(i, j), b = v ? at(i, j + 1) : at(i + 1, j), t = (.5 - a) / (b - a), k = key(i, j, v); pt.set(k, v ? [i + .5, j + .5 + t] : [i + .5 + t, j + .5]); return k; };
  for (let j = -1; j < h; j++) for (let i = -1; i < w; i++) {
    const c = (at(i, j) > .5 ? 1 : 0) | (at(i + 1, j) > .5 ? 2 : 0) | (at(i + 1, j + 1) > .5 ? 4 : 0) | (at(i, j + 1) > .5 ? 8 : 0); if (!c || c === 15) continue;
    const T = () => cut(i, j, 0), B = () => cut(i, j + 1, 0), L = () => cut(i, j, 1), Q = () => cut(i + 1, j, 1), go = (a, b) => next.set(a, b);
    if (c === 1) go(L(), T()); else if (c === 2) go(T(), Q()); else if (c === 3) go(L(), Q()); else if (c === 4) go(Q(), B()); else if (c === 5) { go(L(), T()); go(Q(), B()); } else if (c === 6) go(T(), B()); else if (c === 7) go(L(), B()); else if (c === 8) go(B(), L()); else if (c === 9) go(B(), T()); else if (c === 10) { go(T(), Q()); go(B(), L()); } else if (c === 11) go(B(), Q()); else if (c === 12) go(Q(), L()); else if (c === 13) go(Q(), T()); else if (c === 14) go(T(), L());
  }
  const loops = []; while (next.size) { const s = next.keys().next().value, l = []; let k = s; do { l.push(pt.get(k)); const n = next.get(k); next.delete(k); k = n; } while (k && k !== s && next.has(k)); if (l.length > 8) loops.push(l); } return loops;
}
const area = l => Math.abs(l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
// The ends of an open line stay where they are: past an end, the line is continued as its own reflection.
const smooth = (l, s, closed) => { const n = l.length, r = Math.ceil(s * 2.5), E = l[n - 1], at = i => (closed ? l[(i + n * 4) % n] : i < 0 ? [2 * l[0][0] - l[Math.min(n - 1, -i)][0], 2 * l[0][1] - l[Math.min(n - 1, -i)][1]] : i >= n ? [2 * E[0] - l[Math.max(0, 2 * n - 2 - i)][0], 2 * E[1] - l[Math.max(0, 2 * n - 2 - i)][1]] : l[i]); return l.map((_, i) => { let x = 0, y = 0, t = 0; for (let q = -r; q <= r; q++) { const p = at(i + q), k = Math.exp(-q * q / (2 * s * s)); x += p[0] * k; y += p[1] * k; t += k; } return [x / t, y / t]; }); };

// Where one thing ends and another begins inside the outline.
function inside({ w, h, Z, W, N }, rim) {
  const V = new Float32Array(w * h), H = new Float32Array(w * h), at = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? -1 : j * w + i);
  const hit = (a, b, aa, bb) => {
    if (a < 0 || b < 0 || !W[a] || !W[b]) return 0; const A = W[a], B = W[b], gap = Math.abs(Z[a] - Z[b]); if (gap > (A.hand === B.hand && family(A.part) === family(B.part) ? .42 : .3)) { const low = Z[a] < Z[b] ? [a, aa] : [b, bb], next = low[1] >= 0 && W[low[1]] ? Math.abs(Z[low[0]] - Z[low[1]]) : 1e9; if (gap > 2.2 * next) return 10; } // a real drop, not a surface curving away
    if (A.hand !== B.hand || (A.part !== B.part && (A.part === 'sleeve' || B.part === 'sleeve'))) return 9; if (A.part === B.part) return 0;
    const n = aa >= 0 && bb >= 0 && N[aa] && N[bb] && W[aa].hand === A.hand && W[bb].hand === B.hand ? dot(N[aa], N[bb]) : dot(N[a], N[b]), fa = family(A.part), fb = family(B.part);
    if (fa !== fb && fa !== 'palm' && fb !== 'palm') return n < .97 ? 5 : 0; if (fa !== fb) { const tip = fa === 'palm' ? B.part : A.part; return !/1$/.test(tip) && n < .72 ? 4 : 0; } return n < .25 ? 3 : 0;
  };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { V[j * w + i] = hit(at(i, j), at(i + 1, j), at(i - 1, j), at(i + 2, j)); H[j * w + i] = hit(at(i, j), at(i, j + 1), at(i, j - 1), at(i, j + 2)); }
  const v2 = V, h2 = H, links = new Map(), firm = new Set(), link = (a, b, v) => { if (v === 9) { firm.add(a); firm.add(b); } for (const [p, q] of [[a, b], [b, a]]) { if (!links.has(p)) links.set(p, new Set()); links.get(p).add(q); } }, id = (i, j) => j * (w + 1) + i;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (v2[j * w + i]) link(id(i + 1, j), id(i + 1, j + 1), v2[j * w + i]); if (h2[j * w + i]) link(id(i, j + 1), id(i + 1, j + 1), h2[j * w + i]); }
  // Edges that run along just inside the outline would only make it look thick, so that strip is cleared. Lines that were crossing it are carried on to the outline at the end.
  const cleared = new Set(); for (const k of links.keys()) if (!firm.has(k) && rim[Math.min(h - 1, Math.floor(k / (w + 1))) * w + Math.min(w - 1, k % (w + 1))] < .935) cleared.add(k);
  for (const k of cleared) { for (const q of links.get(k)) links.get(q)?.delete(k); links.delete(k); } for (const [k, q] of links) if (!q.size) links.delete(k);
  const was = [...cleared].map(k => [k % (w + 1), Math.floor(k / (w + 1))]), met = ([x, y]) => was.some(([p, q]) => Math.abs(p - x) + Math.abs(q - y) < 4);
  // Small breaks are closed, then the longest way through each group of edges becomes a line.
  const ends = [...links].filter(([, s]) => s.size === 1).map(([k]) => k), xy = k => [k % (w + 1), Math.floor(k / (w + 1))];
  for (const a of ends) { let b = null, far = PX * .7; for (const c of ends) if (c !== a && !links.get(a).has(c)) { const [x, y] = xy(a), [p, q] = xy(c), d = Math.hypot(x - p, y - q); if (d < far) { far = d; b = c; } } if (b !== null) link(a, b); }
  // Specks: edges that join up into something smaller than a fingertip aren't lines.
  const specks = least => { const seen = new Set(); for (const k of links.keys()) if (!seen.has(k)) { const all = [k]; seen.add(k); for (const q of all) for (const n of links.get(q)) if (!seen.has(n)) { seen.add(n); all.push(n); } const ps = all.map(xy), wide = i => Math.max(...ps.map(q => q[i])) - Math.min(...ps.map(q => q[i])); if (Math.hypot(wide(0), wide(1)) < PX * least) for (const q of all) links.delete(q); } }; specks(1.15);
  // Spurs: short side branches, and the hooks they leave at the end of a line, are cut back to where they join.
  for (let go = 0; go < 3; go++) for (const k of [...links.keys()]) if (links.get(k)?.size === 1) { const l = [k]; let t = [...links.get(k)][0]; while (links.get(t).size === 2 && l.length < PX * .9) { const n = [...links.get(t)].find(q => q !== l[l.length - 1]); l.push(t); t = n; } if (links.get(t).size > 2) { for (const q of l) links.delete(q); links.get(t).delete(l[l.length - 1]); } }
  specks(1.9);
  const lines = [], used = new Set(), e = (a, b) => (a < b ? a + '_' + b : b + '_' + a), walk = (a, b) => { const l = [a, b]; used.add(e(a, b)); for (;;) { const t = l[l.length - 1], n = [...links.get(t)].filter(q => !used.has(e(t, q))); if (!n.length || links.get(t).size > 2) break; used.add(e(t, n[0])); l.push(n[0]); } return l; };
  for (const [k, s] of links) if (s.size !== 2) for (const b of s) if (!used.has(e(k, b))) lines.push(walk(k, b)); for (const [k, s] of links) for (const b of s) if (!used.has(e(k, b))) lines.push(walk(k, b));
  return lines.map(l => { const free = [l[0], l[l.length - 1]].map(k => links.get(k).size === 1); const pts = l.map(xy); return { free, pts, out: [free[0] && met(pts[0]), free[1] && met(pts[pts.length - 1])] }; }).filter(l => l.pts.length > (l.free.some(Boolean) ? 9 : 2));
}

// ---- smooth curves through points (Schneider's method) ----
const s2 = (a, b) => [a[0] - b[0], a[1] - b[1]], d2 = (a, b) => a[0] * b[0] + a[1] * b[1], u2 = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l]; }, bez = (c, t) => { const m = 1 - t; return [0, 1].map(i => m * m * m * c[0][i] + 3 * m * m * t * c[1][i] + 3 * m * t * t * c[2][i] + t * t * t * c[3][i]); };
function fit(pts, a, b, t1, t2, err, out, deep = 0) {
  const n = b - a, P = pts[a], Q = pts[b], third = Math.hypot(...s2(Q, P)) / 3; if (n < 3) return out.push([P, [P[0] + t1[0] * third, P[1] + t1[1] * third], [Q[0] + t2[0] * third, Q[1] + t2[1] * third], Q]);
  let u = [0]; for (let i = a + 1; i <= b; i++) u.push(u[u.length - 1] + Math.hypot(...s2(pts[i], pts[i - 1]))); const L = u[n] || 1; u = u.map(v => v / L); let c, worst, at;
  for (let go = 0; go < 5; go++) {
    let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0; for (let i = 0; i <= n; i++) { const t = u[i], m = 1 - t, b1 = 3 * m * m * t, b2 = 3 * m * t * t, A = [t1[0] * b1, t1[1] * b1], B = [t2[0] * b2, t2[1] * b2], r = s2(pts[a + i], [0, 1].map(q => P[q] * (m * m * m + b1) + Q[q] * (b2 + t * t * t))); c00 += d2(A, A); c01 += d2(A, B); c11 += d2(B, B); x0 += d2(A, r); x1 += d2(B, r); }
    const D = c00 * c11 - c01 * c01; let k1 = D ? (x0 * c11 - x1 * c01) / D : 0, k2 = D ? (c00 * x1 - c01 * x0) / D : 0; if (k1 < 1e-3 * L || k2 < 1e-3 * L || k1 > L * 2 || k2 > L * 2) k1 = k2 = third;
    c = [P, [P[0] + t1[0] * k1, P[1] + t1[1] * k1], [Q[0] + t2[0] * k2, Q[1] + t2[1] * k2], Q]; worst = 0; at = a + (n >> 1); for (let i = 1; i < n; i++) { const d = Math.hypot(...s2(bez(c, u[i]), pts[a + i])); if (d > worst) { worst = d; at = a + i; } } if (worst < err) return out.push(c);
    u = u.map((t, i) => { const q = s2(bez(c, t), pts[a + i]), h = 1e-3, v = [0, 1].map(k => (bez(c, t + h)[k] - bez(c, t - h)[k]) / 2 / h), g = d2(v, v); return i && i < n && g ? Math.min(1, Math.max(0, t - d2(q, v) / g)) : t; });
  }
  const mid = u2(s2(pts[Math.max(a, at - 2)], pts[Math.min(b, at + 2)])); fit(pts, a, at, t1, mid, err, out, deep + 1); fit(pts, at, b, [-mid[0], -mid[1]], t2, err, out, deep + 1);
}
export function curve(pts, closed, err = .55) {
  const n = pts.length; if (closed) { let k = 0, w = 2; for (let i = 0; i < n; i++) { const a = u2(s2(pts[i], pts[(i - 5 + n) % n])), b = u2(s2(pts[(i + 5) % n], pts[i])), c = d2(a, b); if (c < w) { w = c; k = i; } } pts = [...pts.slice(k), ...pts.slice(0, k), pts[k]]; }
  const cut = [0]; for (let i = 6; i < pts.length - 6; i++) { const ang = q => d2(u2(s2(pts[q], pts[q - 4])), u2(s2(pts[q + 4], pts[q]))); if (ang(i) < .45 && ang(i) <= ang(i - 1) && ang(i) <= ang(i + 1) && i - cut[cut.length - 1] > 5) cut.push(i); } cut.push(pts.length - 1);
  const out = []; for (let i = 0; i < cut.length - 1; i++) { const a = cut[i], b = cut[i + 1]; fit(pts, a, b, u2(s2(pts[Math.min(b, a + 3)], pts[a])), u2(s2(pts[Math.max(a, b - 3)], pts[b])), err, out); } return out;
}
const num = v => { const s = String(Math.round(v * 10) / 10); return s.replace(/^(-?)0\./, '$1.').replace(/^-0$/, '0'); };
const nums = a => a.map(num).reduce((s, v) => s + (s && !v.startsWith('-') ? ' ' : '') + v, '');

// The finished drawing: paths for each kind of thing, in tenths of a centimetre.
export function draw(scene, { creases = true } = {}) {
  const v = look(scene), { w, h, W, N, Z, x0, y1, hands } = v, X = p => [(x0 + p[0] / PX) * U, -(y1 - p[1] / PX) * U], path = (l, closed) => { const q = curve(l, closed, .5).map(c => c.map(X)); let s = 'M' + nums(q[0][0]), at = q[0][0].map(k => Math.round(k * 10) / 10), last = ''; for (const c of q) { const a = c.slice(1).flatMap(p => [p[0] - at[0], p[1] - at[1]]); s += 'c' + nums(a); at = [0, 1].map(i => at[i] + Math.round(a[4 + i] * 10) / 10); } return s + (closed ? 'z' : ''); };
  const fillOf = (test, soft, least = 12) => round(Float32Array.from(W, (q, k) => (q && test(q, k) ? 1 : 0)), w, h, soft).filter(l => area(l) > least).map(l => path(smooth(l, 3.2, true), true)).join('');
  const out = { edge: fillOf(() => true, 1.2) }; hands.forEach((_, i) => { if (i) out['skin' + (i + 1)] = fillOf(q => q.hand === i && q.part !== 'sleeve', 1); out['sleeve' + (i + 1)] = fillOf(q => q.hand === i && q.part === 'sleeve', 1); }); v.things.forEach((_, i) => (out['thing' + (i + 1)] = fillOf(q => q.hand === -1 - i, .8)));
  const dark = k => dot(N[k], LIGHT) < .22; out.shade = fillOf((q, k) => q.hand >= 0 && q.part !== 'sleeve' && dark(k), 2, 320); out.dim = fillOf((q, k) => (q.hand < 0 || q.part === 'sleeve') && dark(k), 2, 110);
  // Nails: on the back of the end of each finger.
  const nail = (q, k) => { if (q.hand < 0) return false; const f = family(q.part), last = f === 'thumb' ? 'thumb2' : f + 3; if (q.part !== last) return false; const H = hands[q.hand], fr = H.frames[f][2], i = k % w, j = (k - i) / w, p = [x0 + (i + .5) / PX, y1 - (j + .5) / PX, Z[k]], tip = H.joints[f][3], r = BONES[f].r[3], d = sub(p, tip), along = dot(d, fr.dir), side = dot(d, unit(fr.side)), up = -dot(d, fr.pad), big = f === 'thumb' ? 1.12 : 1; return up > 0 && dot(N[k], fr.pad) < -.25 && Math.abs((along + .12) / (r * 1.02 * big)) ** 3 + Math.abs(side / (r * .76)) ** 3 < 1; };
  out.nail = fillOf(nail, .9, 14); const solid01 = Float32Array.from(W, q => (q ? 1 : 0)), edge = blur(solid01, w, h, 2), rim = blur(solid01, w, h, PX * .42);
  const deep = ([x, y]) => edge[Math.min(h - 1, Math.round(y)) * w + Math.min(w - 1, Math.round(x))] > .93; // a line that only hugs the outline would just make it look thick
  // Carries a line on, the way it was going, to the outline.
  const carry = (pts, end) => { const l = (end ? pts : [...pts].reverse()).slice(0, -5), a = l[l.length - 1], b = l[Math.max(0, l.length - 11)], d = u2(s2(a, b)), more = []; for (let t = 1; t < PX * 2.1; t++) { const p = [a[0] + d[0] * t, a[1] + d[1] * t], k = Math.round(p[1]) * w + Math.round(p[0]); if (!solid01[k]) { const q = [...l, ...more]; return end ? q : q.reverse(); } more.push(p); } return pts; };
  // plainPalm: seen at a slant, the mound of the thumb ends in a loose line across the palm that looks like a scar, so it's left out.
  const lines = inside(v, rim).flatMap(l => { const d = l.pts.map(deep); if (l.free.some(Boolean) && d.filter(Boolean).length < 9) return []; if (!l.free.some(Boolean)) return [{ pts: l.pts }]; const a = Math.max(0, d.indexOf(true) - 4), b = Math.min(d.length, d.lastIndexOf(true) + 5), pts = l.pts.slice(a, b), loose = l.free[0] && l.free[1]; if (l.free[0] && a === 0) pts.splice(0, 2); if (l.free[1] && b === d.length) pts.splice(-2); if (pts.length <= PX * (loose && !l.out[0] && !l.out[1] ? 2.6 : 1.5)) return []; const wide = i => Math.max(...pts.map(p => p[i])) - Math.min(...pts.map(p => p[i])); if (Math.hypot(wide(0), wide(1)) < PX * (loose ? 1.7 : 1.25)) return []; let q = pts; if (l.out[1]) q = carry(q, true); if (l.out[0]) q = carry(q, false); return [{ pts: q }]; }).filter(l => !scene.plainPalm || l.pts.filter(([x, y]) => { const q = W[Math.min(h - 1, Math.round(y)) * w + Math.min(w - 1, Math.round(x))]; return q && ['palm', 'thumb'].includes(family(q.part)); }).length < l.pts.length * .7); out.line = lines.map(l => path(smooth(l.pts, 3.4, false), false)).join('');
  // Creases: two lines in the palm, and one under each finger joint.
  if (creases) {
    const seen = p => { const i = Math.round((p[0] - x0) * PX - .5), j = Math.round((y1 - p[1]) * PX - .5), k = j * w + i; return i >= 0 && j >= 0 && i < w && j < h && W[k] && Math.abs(Z[k] - p[2]) < .28 && N[k][2] > .35; }, keep = []; const run = (pts, least) => { let l = []; const end = () => { if (l.length >= least) keep.push(l); l = []; }; for (const p of pts) seen(p) ? l.push([(p[0] - x0) * PX, (y1 - p[1]) * PX]) : end(); end(); };
    hands.forEach(H => { const solid = [{ i: H.i, live: H.parts }], drop = (x, y) => { let z = 4; for (let n = 0; n < 60; n++) { const d = near(H.P([x, y, z]), solid, []); if (d < .01) break; z -= Math.max(d * .8, .01); } return H.P([x, y, z]); };
      const bow = (a, b, c) => Array.from({ length: 30 }, (_, i) => { const t = i / 29, m = 1 - t; return [0, 1].map(k => m * m * a[k] + 2 * m * t * b[k] + t * t * c[k]); });
      if (H.z[2] > .1) { run(bow([3.35, 6.5], [.7, 6.3], [.55, 1.9]).map(p => drop(...p)), 7); run(bow([-3.55, 6.2], [-.6, 6.1], [1.35, 8.2]).map(p => drop(...p)), 7); }
      for (const f in BONES) [1, 2].forEach(j => { const fr = H.frames[f][j], at = H.joints[f][j], r = BONES[f].r[j], s = unit(fr.side); if (f === 'thumb' && j === 1) return; if (fr.pad[2] < .25 || (H.pose[f][f === 'thumb' ? j + 2 : j] ?? 0) > 50) return; run(Array.from({ length: 13 }, (_, i) => { const a = (-46 + i * 92 / 12) * Math.PI / 180; return add(add(at, s, Math.sin(a) * r), fr.pad, Math.cos(a) * r); }), 6); });
      // On the back, a short mark over each knuckle.
      for (const f of FINGERS) [0, 1].forEach(j => { const fr = H.frames[f][j], was = j ? H.frames[f][0].pad : H.z, out = unit(add([-fr.pad[0], -fr.pad[1], -fr.pad[2]], was, -1)), at = H.joints[f][j], r = BONES[f].r[j] + (j ? 0 : .14), s = unit(fr.side); if (out[2] < .3) return; const wideA = j ? 27 : 38, t0 = unit(cross(s, out)), t = dot(t0, H.y) < 0 ? t0.map(v => -v) : t0, arch = j ? 0 : .42; run(Array.from({ length: 31 }, (_, i) => { const e = i / 15 - 1, a = e * wideA * Math.PI / 180; return add(add(add(at, s, Math.sin(a) * r), out, Math.cos(a) * r), t, -arch * e * e); }), 12); });
    }); out.crease = keep.map(l => path(smooth(l, 2, false), false)).join('');
  }
  const mm = (l, i) => [Math.min(...l.map(p => p[i])), Math.max(...l.map(p => p[i]))]; const all = []; for (let k = 0; k < W.length; k++) if (W[k]) all.push(k); let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const k of all) { const i = k % w, j = (k - i) / w; a = Math.min(a, i); b = Math.max(b, i); c = Math.min(c, j); d = Math.max(d, j); }
  const [l, t] = X([a, c]), [rr, bb] = X([b + 1, d + 1]); out.box = [l - 4, t - 4, rr - l + 8, bb - t + 8].map(Math.round);
  for (const k in out) if (out[k] === '') delete out[k]; return { art: out, view: v };
}
