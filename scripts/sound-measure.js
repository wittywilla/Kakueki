// How loud a sound is, the way ears hear it (ITU-R BS.1770): the loudest 400 ms, in LUFS. A short sound is measured with silence after it, so a click isn't called loud.
export function level(d, rate = 44100) {
  const pass = (x, b, a) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const y = new Float64Array(x.length); for (let i = 0; i < x.length; i++) { const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
  const shelf = () => { const A = 10 ** (4 / 40), w = 2 * Math.PI * 1500 / rate, c = Math.cos(w), al = Math.sin(w) / 2 / Math.SQRT1_2, s = 2 * Math.sqrt(A) * al, a0 = A + 1 - (A - 1) * c + s; return [[A * (A + 1 + (A - 1) * c + s) / a0, -2 * A * (A - 1 + (A + 1) * c) / a0, A * (A + 1 + (A - 1) * c - s) / a0], [2 * (A - 1 - (A + 1) * c) / a0, (A + 1 - (A - 1) * c - s) / a0]]; };
  const high = () => { const w = 2 * Math.PI * 38 / rate, c = Math.cos(w), al = Math.sin(w), a0 = 1 + al; return [[(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0], [-2 * c / a0, (1 - al) / a0]]; };
  const k = pass(pass(d, ...shelf()), ...high()), n = Math.round(rate * .4), step = Math.round(rate * .02); let best = 0; const sums = new Float64Array(k.length + 1); for (let i = 0; i < k.length; i++) sums[i + 1] = sums[i] + k[i] * k[i];
  for (let a = 0; a === 0 || a + n <= k.length; a += step) best = Math.max(best, (sums[Math.min(k.length, a + n)] - sums[a]) / n); return -.691 + 10 * Math.log10(best + 1e-12);
}
export const peakOf = d => { let p = 0; for (const v of d) if (Math.abs(v) > p) p = Math.abs(v); return p; };
export const crest = d => 20 * Math.log10(peakOf(d) / Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length));
// Seconds of silence before the sound starts.
export const silence = (d, rate = 44100) => { const p = peakOf(d) * .02; let i = 0; while (i < d.length && Math.abs(d[i]) < p) i++; return i / rate; };
