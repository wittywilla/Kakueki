// Makes the two small textures of the stamp book: client/book/paper.png (fibres and grain, to lay over any page) and client/book/ink.png (where a rubber stamp leaves less ink).
// Both are worked out from numbers, so there's nothing in them from anybody else. They join up at every edge. Run it after changing something: node scripts/paper.js
import { mkdirSync, writeFileSync } from 'node:fs'; import { crc32, deflateSync } from 'node:zlib';
let seed = 20270101; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const chunk = (type, body) => { const b = Buffer.alloc(body.length + 12); b.writeUInt32BE(body.length, 0); b.write(type, 4, 'latin1'); body.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + body.length)) >>> 0, 8 + body.length); return b; };
// at(x, y) -> [grey, alpha], each 0 to 255.
function png(size, at) { const raw = Buffer.alloc(size * (size * 2 + 1)); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const [g, a] = at(x, y), o = y * (size * 2 + 1) + 1 + x * 2; raw[o] = g; raw[o + 1] = Math.max(0, Math.min(255, Math.round(a))); } const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 4; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); }
// Smooth noise that repeats: random heights on a grid of n by n, with soft steps between them.
function noise(size, n) { const grid = Array.from({ length: n * n }, rnd), soft = t => t * t * (3 - 2 * t), g = (x, y) => grid[(y % n) * n + x % n]; return (x, y) => { const u = x / size * n, v = y / size * n, i = Math.floor(u), j = Math.floor(v), a = soft(u - i), b = soft(v - j); return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; }; }
const out = new URL('../client/book/', import.meta.url); mkdirSync(out, { recursive: true });
{
  const size = 220, big = noise(size, 5), mid = noise(size, 22), ink = new Float32Array(size * size);
  // Fibres: short, curved hairs, a few lighter than the page and most darker.
  for (let f = 0; f < 90; f++) { let x = rnd() * size, y = rnd() * size, a = rnd() * 6.3; const bend = (rnd() - .5) * .12, strong = (rnd() < .35 ? -1 : 1) * (6 + rnd() * 9), long = 10 + rnd() * 26; for (let i = 0; i < long; i++) { x += Math.cos(a); y += Math.sin(a); a += bend; ink[((Math.round(y) % size + size) % size) * size + (Math.round(x) % size + size) % size] += strong; } }
  const dark = Float32Array.from({ length: size * size }, (_, i) => { const x = i % size, y = Math.floor(i / size); return (big(x, y) - .5) * 15 + (mid(x, y) - .5) * 9 + (Math.round(rnd() * 3) - 1.5) * 2.4 + ink[i]; });
  writeFileSync(new URL('paper.png', out), png(size, (x, y) => { const v = Math.round(dark[y * size + x] / 2) * 2; return v >= 0 ? [60, v] : [255, -v * 1.6]; }));
}
{
  const size = 200, patch = noise(size, 4), fine = noise(size, 34), spots = new Float32Array(size * size);
  for (let s = 0; s < 120; s++) { const cx = rnd() * size, cy = rnd() * size, r = .5 + rnd() ** 4 * 2.1; for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) { const k = ((y % size + size) % size) * size + (x % size + size) % size, d = Math.hypot(x - cx, y - cy); spots[k] = Math.max(spots[k], Math.min(1, r + .5 - d)); } }
  writeFileSync(new URL('ink.png', out), png(size, (x, y) => { const dry = Math.max(0, patch(x, y) - .52) * 1.5, grain = Math.max(0, fine(x, y) - .6) * (.35 + dry * 1.3); return [0, Math.round((1 - Math.min(.5, dry * .28 + grain)) * (1 - spots[y * size + x] * .5) * 63) * 255 / 63]; }));
}
