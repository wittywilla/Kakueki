// Puts an update to the course underneath what an owner changed, line by line. Lines only one side touched go in by themselves.
// Where both changed the same lines, the owner's stay, and the difference is handed back so they can choose.

// What changed between two lists of lines: [from, to, from in b, to in b], in order. Everything between is the same in both.
export function changes(a, b) {
  let s = 0, ea = a.length, eb = b.length; while (s < ea && s < eb && a[s] === b[s]) s++; while (ea > s && eb > s && a[ea - 1] === b[eb - 1]) { ea--; eb--; }
  const n = ea - s, m = eb - s; if (!n && !m) return []; if (!n || !m || n + m > 20000) return [[s, ea, s, eb]];
  // The shortest way from one to the other (Myers), a step at a time, remembering each step to walk back along.
  const max = Math.min(n + m, 3000), v = new Int32Array(2 * max + 2), steps = []; let d = 0, done = false;
  for (; d <= max && !done; d++) { steps.push(v.slice(max - d, max + d + 2)); for (let k = -d; k <= d; k += 2) { let x = k === -d || (k !== d && v[max + k - 1] < v[max + k + 1]) ? v[max + k + 1] : v[max + k - 1] + 1, y = x - k; while (x < n && y < m && a[s + x] === b[s + y]) { x++; y++; } v[max + k] = x; if (x >= n && y >= m) { done = true; break; } } }
  if (!done) return [[s, ea, s, eb]];
  const out = []; let x = n, y = m; const same = (x0, x1, y0, y1) => { const t = out[0]; if (t && t[0] === x1 && t[2] === y1) { t[0] = x0; t[2] = y0; } else out.unshift([x0, x1, y0, y1]); };
  for (d = steps.length - 1; d > 0; d--) { const u = steps[d], at = k => u[k + d], k = x - y, up = k === -d || (k !== d && at(k - 1) < at(k + 1)), px = up ? at(k + 1) : at(k - 1), py = px - (up ? k + 1 : k - 1); while (x > px + (up ? 0 : 1) && y > py + (up ? 1 : 0)) { x--; y--; } same(px, x, py, y); x = px; y = py; }
  return out.map(([p, q, r, t]) => [p + s, q + s, r + s, t + s]);
}
const meet = (p, q) => Math.max(p[0], q[0]) < Math.min(p[1], q[1]) || (p[0] === p[1] && q[0] < p[0] && p[0] < q[1]) || (q[0] === q[1] && p[0] < q[0] && q[0] < p[1]);
// base: the original the owner started from. mine: theirs. ours: the original now. Gives back { text, clashes: [{ at, before, mine, ours }], base }.
// at is the clash's first line in text, and from its first line in base, both counted from 0. base is what to keep for next time: the original now, still holding the old lines where there's something to choose.
export function merge(base, mine, ours) {
  const b = base.split('\n'), m = mine.split('\n'), o = ours.split('\n'), A = changes(b, m), B = changes(b, o), out = [], next = [], clashes = []; let i = 0, j = 0, at = 0;
  const keep = to => { for (; at < to; at++) { out.push(b[at]); next.push(b[at]); } };
  while (i < A.length || j < B.length) {
    const p = A[i], q = B[j];
    if (p && q && !meet(p, q)) {
      // Two additions in the same place both go in, the owner's first. A line that's in both goes in once.
      if (p[0] === p[1] && q[0] === q[1] && p[0] === q[0]) { keep(p[0]); const x = m.slice(p[2], p[3]), y = o.slice(q[2], q[3]); out.push(...x, ...y.filter(l => !l.trim() || !x.includes(l))); next.push(...y); i++; j++; continue; }
      if (p[0] < q[0] || (p[0] === q[0] && p[1] <= q[1])) one(p, m, false), i++; else one(q, o, true), j++; continue;
    }
    if (!q) { one(p, m, false); i++; continue; } if (!p) { one(q, o, true); j++; continue; }
    // Gathers everything that overlaps into one clash.
    let lo = Math.min(p[0], q[0]), hi = Math.max(p[1], q[1]); const i0 = i, j0 = j; i++; j++; for (let more = true; more;) { more = false; while (i < A.length && A[i][0] < hi) { hi = Math.max(hi, A[i++][1]); more = true; } while (j < B.length && B[j][0] < hi) { hi = Math.max(hi, B[j++][1]); more = true; } }
    const side = (list, from, to, all) => all.slice(list[from][2] - (list[from][0] - lo), list[to - 1][3] + (hi - list[to - 1][1])), x = side(A, i0, i, m), y = side(B, j0, j, o), was = b.slice(lo, hi); keep(lo); at = hi;
    // Neighbouring lines changed one for one are weighed one at a time, so only the line both touched needs a choice.
    if (was.length > 1 && x.length === was.length && y.length === was.length) { was.forEach((l, k) => { const mineSame = x[k] === l, both = !mineSame && y[k] !== l && x[k] !== y[k]; if (both) clashes.push({ at: out.length, from: next.length, before: [l], mine: [x[k]], ours: [y[k]] }); out.push(mineSame ? y[k] : x[k]); next.push(both ? l : y[k]); }); continue; }
    if (x.join('\n') === y.join('\n')) { out.push(...x); next.push(...y); } else { clashes.push({ at: out.length, from: next.length, before: was, mine: x, ours: y }); out.push(...x); next.push(...was); }
  }
  keep(b.length); return { text: out.join('\n'), clashes, base: next.join('\n') };
  function one(h, from, theirs) { keep(h[0]); const x = from.slice(h[2], h[3]); out.push(...x); next.push(...(theirs ? x : b.slice(h[0], h[1]))); at = h[1]; }
}
