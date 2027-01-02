// Turns the shapes in a piece of SVG into points, without a browser, so a test can look at the drawing itself and not only at the box around it.
const turnBy = { translate: ([x, y = 0]) => [1, 0, 0, 1, x, y], scale: ([x, y = x]) => [x, 0, 0, y, 0, 0], rotate: ([a, x = 0, y = 0]) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y]; }, matrix: v => v, skewX: ([a]) => [1, 0, Math.tan(a * Math.PI / 180), 1, 0, 0] };
const times = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const nums = s => (s.match(/-?(?:\d*\.\d+|\d+)(?:e-?\d+)?/g) || []).map(Number), N = 8;
// The lines of a path, each a list of points. An arc is taken as a straight line with a bulge, which is near enough here.
function lines(d) {
  const out = []; let x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, was = '', cur = [];
  for (const [, c, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const C = c.toUpperCase(), rel = c !== C, v = C === 'A' ? arcs(rest) : nums(rest), size = { M: 2, L: 2, H: 1, V: 1, Q: 4, T: 2, C: 6, S: 4, A: 7, Z: 0 }[C];
    if (C === 'Z') { cur.push([sx, sy]); x = sx; y = sy; was = 'Z'; continue; }
    for (let k = 0; k < v.length; k += size) {
      const a = v.slice(k, k + size), X = i => a[i] + (rel ? x : 0), Y = i => a[i] + (rel ? y : 0), to = (nx, ny, f) => { for (let j = 1; j <= N; j++) cur.push(f(j / N)); x = nx; y = ny; };
      if (C === 'M' && k === 0) { if (cur.length) out.push(cur); x = X(0); y = Y(1); sx = x; sy = y; cur = [[x, y]]; was = 'M'; continue; }
      if (was === 'Z') { out.push(cur); cur = [[x, y]]; }
      const x0 = x, y0 = y, line = (nx, ny) => to(nx, ny, t => [x0 + (nx - x0) * t, y0 + (ny - y0) * t]), quad = (qx, qy, nx, ny) => { to(nx, ny, t => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * qx + t * t * nx, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * qy + t * t * ny]); px = qx; py = qy; }, cube = (ax, ay, bx, by, nx, ny) => { to(nx, ny, t => [(1 - t) ** 3 * x0 + 3 * t * (1 - t) ** 2 * ax + 3 * t * t * (1 - t) * bx + t ** 3 * nx, (1 - t) ** 3 * y0 + 3 * t * (1 - t) ** 2 * ay + 3 * t * t * (1 - t) * by + t ** 3 * ny]); px = bx; py = by; };
      if (C === 'M' || C === 'L') line(X(0), Y(1)); else if (C === 'H') line(X(0), y); else if (C === 'V') line(x, a[0] + (rel ? y : 0)); else if (C === 'A') line(X(5), Y(6));
      else if (C === 'Q') quad(X(0), Y(1), X(2), Y(3)); else if (C === 'T') quad(/[QT]/.test(was) ? 2 * x - px : x, /[QT]/.test(was) ? 2 * y - py : y, X(0), Y(1));
      else if (C === 'C') cube(X(0), Y(1), X(2), Y(3), X(4), Y(5)); else if (C === 'S') cube(/[CS]/.test(was) ? 2 * x - px : x, /[CS]/.test(was) ? 2 * y - py : y, X(0), Y(1), X(2), Y(3));
      was = C;
    }
  }
  if (cur.length) out.push(cur); return out;
}
const arcs = s => [...s.matchAll(/(-?[\d.]+)[\s,]*(-?[\d.]+)[\s,]*(-?[\d.]+)[\s,]*([01])[\s,]*([01])[\s,]*(-?\d*\.?\d+)[\s,]*(-?\d*\.?\d+)/g)].flatMap(m => m.slice(1).map(Number));
// Every shape: { fill, wide, runs }, with points where they end up. wide is half the width of its outline.
export function shapes(svg) {
  const out = [], stack = [{ m: [1, 0, 0, 1, 0, 0] }];
  for (const [, close, tag, attrs, self] of svg.replace(/<(defs|clipPath|mask|pattern|title)\b[\s\S]*?<\/\1>/g, '').matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g)) {
    if (close) { if (/^(g|svg|a|text|tspan)$/.test(tag)) stack.pop(); continue; } const up = stack.at(-1), at = k => attrs.match(new RegExp(`(?:^|\\s)${k}="([^"]*)"`))?.[1]; let m = up.m; for (const [, f, v] of (at('transform') || '').matchAll(/(\w+)\(([^)]*)\)/g)) m = times(m, turnBy[f](nums(v)));
    const here = { m, fill: at('fill') ?? up.fill, stroke: at('stroke') ?? up.stroke, w: at('stroke-width') ?? up.w }; if (!self && /^(g|svg|a|text|tspan)$/.test(tag)) stack.push(here);
    const n = k => +(at(k) || 0); let runs = null; if (tag === 'path') runs = lines(at('d')); else if (tag === 'rect') { const [x, y, w, h] = ['x', 'y', 'width', 'height'].map(n); runs = lines(`M${x} ${y}h${w}v${h}h${-w}z`); } else if (tag === 'circle' || tag === 'ellipse') { const rx = n('r') || n('rx'), ry = n('r') || n('ry'); runs = [Array.from({ length: 25 }, (_, i) => [n('cx') + rx * Math.cos(i * .2618), n('cy') + ry * Math.sin(i * .2618)])]; }
    if (runs) out.push({ fill: here.fill !== 'none', wide: here.stroke && here.stroke !== 'none' ? (+here.w || 1) / 2 * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) : 0, runs: runs.map(r => r.map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]])) });
  }
  return out;
}
const inside = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const along = (x, y, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - t * dx, y - ay - t * dy); };
// How far a point is from the nearest ink. 0 is on the drawing.
export const gap = (list, x, y) => { let d = Infinity; for (const s of list) for (const r of s.runs) { if (s.fill && r.length > 2 && inside(r, x, y)) return 0; for (let i = 1; i < r.length; i++) d = Math.min(d, along(x, y, r[i - 1], r[i]) - s.wide); } return Math.max(0, d); };
// Whether any of it is drawn inside [left, top, right, bottom].
export const inBox = (list, [l, t, r, b]) => { for (const s of list) for (const u of s.runs) if (u.some(([x, y]) => x > l && x < r && y > t && y < b) || s.fill && u.length > 2 && [[l, t], [r, t], [l, b], [r, b], [(l + r) / 2, (t + b) / 2]].some(([x, y]) => inside(u, x, y))) return true; return false; };
