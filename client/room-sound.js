// The sounds things in My Room make. All made here from plain tones, all short and quiet, and only when someone asks for one.
import { effectsOn } from './sound.js';
let ctx = null;
const tone = (c, o, t, f, len, { peak = .16, type = 'sine', attack = .005, slide } = {}) => { const s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); if (slide) s.frequency.exponentialRampToValueAtTime(slide, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(g).connect(o); s.start(t); s.stop(t + len + .05); };
const noise = (c, o, t, len, { freq = 1500, peak = .1, q = 1, slide } = {}) => { const n = c.sampleRate * len | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + len); f.Q.value = q; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + len * .15); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(o); s.start(t); };
const bell = (c, o, t, f, len, peak = .12) => { tone(c, o, t, f, len, { peak }); tone(c, o, t, f * 2.76, len * .5, { peak: peak * .35 }); tone(c, o, t, f * 5.4, len * .22, { peak: peak * .15 }); };
const pluck = (c, o, t, f, len = .9) => { tone(c, o, t, f, len, { type: 'triangle', peak: .17 }); tone(c, o, t, f * 2, len * .5, { peak: .05 }); };
export const SOUNDS = {
  chime: (c, o, t) => [[0, 2637], [.34, 3136], [.5, 2637], [1.1, 2794]].forEach(([d, f]) => bell(c, o, t + d, f, 1.5, .07)),
  coin: (c, o, t) => { bell(c, o, t, 1976, .5, .09); bell(c, o, t + .09, 2637, .8, .09); },
  wood: (c, o, t) => { tone(c, o, t, 420, .12, { type: 'triangle', peak: .28, slide: 300 }); tone(c, o, t + .2, 380, .12, { type: 'triangle', peak: .2, slide: 280 }); },
  clack: (c, o, t) => [0, .16, .3, .6].forEach(d => { tone(c, o, t + d, 1150, .07, { type: 'triangle', peak: .2, slide: 800 }); }),
  koto: (c, o, t) => [587, 622, 784, 880, 932, 880, 784].forEach((f, i) => pluck(c, o, t + i * .2, f / 2, 1.3)),
  shamisen: (c, o, t) => [294, 392, 440, 392, 294].forEach((f, i) => { pluck(c, o, t + i * .21, f, .5); noise(c, o, t + i * .21, .03, { freq: 2400, peak: .12 }); }),
  drum: (c, o, t) => [[0, 92], [.34, 92], [.52, 92], [.7, 128]].forEach(([d, f]) => { tone(c, o, t + d, f, .5, { peak: .4, slide: f * .6 }); noise(c, o, t + d, .04, { freq: 500, peak: .1 }); }),
  flute: (c, o, t) => [784, 880, 1047, 880, 784, 659].forEach((f, i) => { tone(c, o, t + i * .26, f, .3, { peak: .09, attack: .04 }); noise(c, o, t + i * .26, .22, { freq: f * 2, peak: .012, q: 4 }); }),
  kettle: (c, o, t) => { noise(c, o, t, 1.8, { freq: 2200, slide: 3400, peak: .05 }); tone(c, o, t + .7, 1400, 1.1, { peak: .035, slide: 2100, attack: .4 }); },
  water: (c, o, t) => [0, .22, .3, .62, .84].forEach((d, i) => tone(c, o, t + d, 620 + i * 130 % 400, .13, { peak: .11, slide: 1350 + i * 90 })),
  bamboo: (c, o, t) => { noise(c, o, t, .8, { freq: 900, slide: 1900, peak: .05 }); tone(c, o, t + 1, 520, .16, { type: 'triangle', peak: .32, slide: 390 }); tone(c, o, t + 1.02, 1560, .05, { peak: .1 }); },
  tick: (c, o, t) => [0, .5, 1, 1.5].forEach((d, i) => tone(c, o, t + d, i % 2 ? 1500 : 1900, .035, { type: 'triangle', peak: .17 })),
  clock: (c, o, t) => [0, .9, 1.8].forEach(d => { bell(c, o, t + d, 440, 1.5, .13); tone(c, o, t + d, 220, 1.3, { peak: .07 }); }),
  paper: (c, o, t) => [0, .2].forEach(d => noise(c, o, t + d, .18, { freq: 4200, slide: 2600, peak: .09 })),
  squeak: (c, o, t) => [0, .2].forEach(d => tone(c, o, t + d, 900, .12, { peak: .1, slide: 1500 })),
  spin: (c, o, t) => noise(c, o, t, 1.6, { freq: 700, slide: 300, peak: .09, q: 3 }),
  rattle: (c, o, t) => many(6, i => noise(c, o, t + i * .09, .05, { freq: 3000, peak: .12, q: 2 })),
  train: (c, o, t) => [0, .12, .6, .72, 1.2, 1.32].forEach(d => { tone(c, o, t + d, 130, .09, { peak: .25 }); noise(c, o, t + d, .05, { freq: 800, peak: .09 }); }),
  whistle: (c, o, t) => [0, .32].forEach((d, i) => { tone(c, o, t + d, 2350, i ? .5 : .2, { peak: .06, attack: .02 }); tone(c, o, t + d, 2430, i ? .5 : .2, { peak: .05, attack: .02 }); }),
  platform: (c, o, t) => [659, 784, 988, 880, 784, 988].forEach((f, i) => bell(c, o, t + i * .2, f, .7, .09)),
  cricket: (c, o, t) => [0, .5, 1].forEach(d => many(5, i => tone(c, o, t + d + i * .055, 4300, .04, { peak: .03 }))),
  sparkle: (c, o, t) => many(9, i => { noise(c, o, t + i * .13 + (i % 3) * .03, .07, { freq: 5200, peak: .06, q: 2 }); }),
  organ: (c, o, t) => [523, 659, 784, 1047, 784, 659].forEach((f, i) => bell(c, o, t + i * .24, f * 2, .9, .06)),
  pop: (c, o, t) => tone(c, o, t, 320, .13, { peak: .24, slide: 900 }),
  slurp: (c, o, t) => [0, .5].forEach(d => noise(c, o, t + d, .38, { freq: 900, slide: 2400, peak: .07, q: 3 })),
  purr: (c, o, t) => many(18, i => noise(c, o, t + i * .07, .06, { freq: 190, peak: .17, q: 2 })),
  ding: (c, o, t) => bell(c, o, t, 1568, 1.6, .12),
  gong: (c, o, t) => { bell(c, o, t, 196, 3, .22); tone(c, o, t, 98, 2.6, { peak: .14 }); },
};
const many = (n, f) => { for (let i = 0; i < n; i++) f(i); };
export function roomSound(name) {
  if (!SOUNDS[name] || !effectsOn()) return false; const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return false;
  try { ctx ??= new A(); ctx.resume?.(); const o = ctx.createGain(); o.gain.value = .6; o.connect(ctx.destination); SOUNDS[name](ctx, o, ctx.currentTime + .02); return true; } catch { return false; }
}
