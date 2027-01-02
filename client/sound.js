// Sound effects and background noise. Games and lessons only write a name: sfx('door-konbini'), cue('right') or ambience('rain').
// The names are in sound-list.js, with who made each one. The older ones are generated here, in FX and BEDS. A name nobody knows stays silent. Quiet by design, and background noise always fades in.
import { muted } from './core.js'; import { SOUNDS } from './sound-list.js';
// Everything passes through here on its way to the speakers. Deep rumble is taken out, sounds that pile up are held down, and nothing can ever go past the ceiling.
const CEILING = .3;
function guard(c, level) {
  const into = c.createGain(), cut = [0, 1].map(() => { const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 120; f.Q.value = .7; return f; }), hold = c.createDynamicsCompressor(), trim = c.createGain(), cap = c.createWaveShaper(), low = c.createGain(), end = c.createGain();
  into.gain.value = level; hold.threshold.value = -26; hold.knee.value = 8; hold.ratio.value = 12; hold.attack.value = .003; hold.release.value = .2; trim.gain.value = .4; // the browser's compressor turns everything up by itself, so this turns it back down
  cap.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 1024 - 1; return CEILING * Math.tanh(x / CEILING); });
  into.connect(cut[0]).connect(cut[1]).connect(hold).connect(trim).connect(cap).connect(low).connect(end).connect(c.destination); return { into, cap, low, end };
}
const LEVEL = .3, UNDER = .13; // UNDER: how much is left of every sound while someone speaks
let ctx = null, out = null, even = null, low = null, end = null, talking = false, recent = new Map(), live = [], bg = null, noiseBuf = null;
export const effectsOn = () => { try { return !muted() && localStorage.getItem('kk-sfx') !== '0'; } catch { return !muted(); } };
export const effectsWanted = () => { try { return localStorage.getItem('kk-sfx') !== '0'; } catch { return true; } };
export const setEffects = on => { try { localStorage.setItem('kk-sfx', on ? '1' : '0'); } catch {} if (!on) ambience(null); };
// Calmer sounds: what you got right or wrong can still be heard, but the little taps, the characters, the comedy and the background are left out.
export const calm = () => { try { return localStorage.getItem('kk-calm') === '1'; } catch { return false; } };
export const setCalm = on => { try { localStorage.setItem('kk-calm', on ? '1' : '0'); } catch {} if (on) ambience(null); };
const LIBRARY = new Map(SOUNDS.map(s => [s.name, s])), BUSY = new Set(['Interface', 'Characters', 'Comedy and play', 'Background']), SMALL = new Set(['tap', 'beep', 'pick', 'place', 'lift', 'drop', 'steam', 'snooze']);
const spared = name => calm() && (LIBRARY.has(name) ? BUSY.has(LIBRARY.get(name).group) : SMALL.has(name));
// Nothing sounds before the person has touched the page. Otherwise the browser would save it all up and play it at the first tap.
let touched = false, later = null;
const begun = () => touched || !!globalThis.navigator?.userActivation?.hasBeenActive;
for (const k of ['pointerdown', 'keydown', 'click']) document.addEventListener(k, () => { if (touched) return; touched = true; if (later) { const name = later; later = null; ambience(name); } }, true);

const noiseOf = c => { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
const env = (c, to, t, peak, attack, len) => { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(to); return g; };
function tone(c, to, t, freq, len = .3, { type = 'sine', peak = .3, attack = .008, slide } = {}) {
  const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len); o.connect(env(c, to, t, peak, attack, len)); o.start(t); o.stop(t + len + .05);
}
const bell = (c, to, t, f, len = 1) => { tone(c, to, t, f, len, { peak: .26 }); tone(c, to, t, f * 2, len * .6, { peak: .08 }); tone(c, to, t, f * 3.01, len * .3, { peak: .03 }); };
function hiss(c, to, t, len, { freq = 1200, q = .7, type = 'bandpass', peak = .25, attack = .02, slide } = {}) {
  const n = c.createBufferSource(), f = c.createBiquadFilter(); n.buffer = noiseBuf ||= noiseOf(c); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + len);
  n.connect(f).connect(env(c, to, t, peak, attack, len)); n.start(t, Math.random()); n.stop(t + len + .05);
}
// Melodies are our own, in the spirit of a shop door and a platform rather than copies of real ones.
const wood = (c, to, t, f, len) => { tone(c, to, t, f, len, { peak: .3, attack: .004 }); tone(c, to, t, f * 3.9, .07, { peak: .06, attack: .002 }); hiss(c, to, t, .03, { freq: 1100, peak: .05, attack: .002 }); }; // like a small marimba
const CHEERS = [[[523, 659, 784], .085], [[392, 523, 659, 784], .07], [[587, 740, 880], .09], [[659, 784, 659, 880], .075], [[440, 554, 659, 880], .07]]; let cheer = 0;
const TUNE_NEXT = [[392, 0, .5], [523, .2, .5], [659, .4, .7], [587, .75, .5], [494, .95, .5], [587, 1.15, .6], [523, 1.5, 1.2]];
// Lessons use many small sounds, so each has a few versions and never plays the same one twice running.
const last = new Map(), other = (name, list) => { let n = Math.random() * list.length | 0; if (n === last.get(name)) n = (n + 1) % list.length; last.set(name, n); return list[n]; };
const soft = (c, to, t, f, len, peak = .16) => { tone(c, to, t, f, len, { peak, attack: .025 }); tone(c, to, t, f * 2, len * .5, { peak: peak * .18, attack: .02 }); }; // rounded, like a hum
const KEYS = [1, 1.1225, .8909]; // the same rise, a tone higher or lower
const rise = (name, ratios, gap, shine) => (c, o, t) => { const k = other(name, KEYS); ratios.forEach((r, i) => wood(c, o, t + i * gap, 440 * k * r, i === ratios.length - 1 ? .6 : .3)); if (shine) bell(c, o, t + ratios.length * gap, 880 * k * shine, .7); };
const tune = (name, tunes, body) => (c, o, t) => other(name, tunes).forEach(([f, at, len]) => { bell(c, o, t + at, f, len); if (body) tone(c, o, t + at, f / 2, len, { peak: body, attack: .02 }); });
export const FX = {
  near: (c, o, t) => other('near', [[523, 587], [587, 659], [494, 587]]).forEach((f, i) => soft(c, o, t + i * .14, f, .32)), // goes up and stays open, like "almost?"
  miss: (c, o, t) => other('miss', [[440, 370, 392], [392, 330, 370], [466, 392, 415]]).forEach((f, i) => soft(c, o, t + i * .15, f, i === 2 ? .5 : .28, .14)), // a small sigh that lifts again at the end
  saved: (c, o, t) => { const [a, b, d] = other('saved', [[440, 554, 880], [494, 587, 988], [392, 523, 784]]); soft(c, o, t, a, .22); wood(c, o, t + .13, b, .3); bell(c, o, t + .28, d, .7); },
  run1: rise('run1', [1, 1.25, 1.5, 2], .07), run2: rise('run2', [1, 1.125, 1.25, 1.5, 2], .065), run3: rise('run3', [1, 1.25, 1.5, 2, 2.5], .065, 1.5),
  pick: (c, o, t) => tone(c, o, t, other('pick', [494, 554, 440, 523]), .09, { peak: .1, attack: .006, slide: 620 }),
  place: (c, o, t) => { const f = other('place', [392, 440, 494, 523, 587]); tone(c, o, t, f, .11, { peak: .13, attack: .004 }); hiss(c, o, t, .03, { freq: 1100, peak: .025, attack: .003 }); },
  pair: (c, o, t) => other('pair', [[523, 784], [587, 880], [440, 659], [494, 740]]).forEach((f, i) => soft(c, o, t + i * .07, f, .26, .14)),
  depart: (c, o, t) => { hiss(c, o, t, 1, { freq: 420, slide: 1100, peak: .1, attack: .45 }); other('depart', [[587, 880], [659, 988], [523, 784]]).forEach((f, i) => bell(c, o, t + .05 + i * .2, f, .6)); },
  pass: (c, o, t) => { hiss(c, o, t, .75, { freq: 1300, slide: 420, peak: .09, attack: .25 }); [0, .1, .32, .42].forEach(d => tone(c, o, t + .1 + d, 210, .07, { peak: .07, slide: 150 })); soft(c, o, t + .2, other('pass', [784, 880, 698]), .5, .12); },
  arrived: tune('arrived', [[[523, 0, .4], [659, .16, .4], [587, .32, .4], [784, .52, 1]], [[587, 0, .4], [494, .16, .4], [659, .34, .4], [740, .52, 1]], [[659, 0, .4], [784, .18, .4], [698, .36, .4], [880, .56, 1]]]),
  terminus: tune('terminus', [[[392, 0, .4], [523, .17, .4], [659, .34, .5], [587, .6, .4], [698, .77, .4], [880, .94, .5], [784, 1.25, .5], [1047, 1.5, 1.4]], [[440, 0, .4], [554, .17, .4], [494, .34, .5], [659, .6, .4], [740, .77, .4], [659, .94, .5], [831, 1.25, .5], [880, 1.5, 1.4]]], .07),
  // Express challenges. The countdown is two soft taps and a send-off, and each train arrives with its own tune, a little grander each time.
  xtick: (c, o, t) => soft(c, o, t, other('xtick', [392, 415, 370]), .22, .12),
  xgo: (c, o, t) => { hiss(c, o, t, .7, { freq: 420, slide: 1000, peak: .07, attack: .3 }); other('xgo', [[523, 784], [587, 880], [494, 740]]).forEach((f, i) => soft(c, o, t + i * .11, f, .4, .15)); },
  xswitch: (c, o, t) => other('xswitch', [[659, 523], [587, 494], [698, 587]]).forEach((f, i) => soft(c, o, t + i * .16, f, .4, .11)),
  xpass: (c, o, t) => { hiss(c, o, t, .5, { freq: 500, slide: 1300, peak: .06, attack: .2 }); other('xpass', [[587, 740, 988], [523, 659, 880], [659, 831, 1047]]).forEach((f, i) => soft(c, o, t + i * .08, f, .35, .12)); },
  xrapid: tune('xrapid', [[[523, 0, .35], [659, .15, .35], [784, .3, .9]], [[587, 0, .35], [740, .15, .35], [880, .3, .9]]], .05),
  xexpress: tune('xexpress', [[[523, 0, .3], [659, .13, .3], [784, .26, .35], [659, .42, .3], [1047, .58, 1]], [[494, 0, .3], [622, .13, .3], [740, .26, .35], [622, .42, .3], [988, .58, 1]]], .06),
  xlimited: tune('xlimited', [[[440, 0, .3], [554, .12, .3], [659, .24, .3], [880, .36, .45], [740, .6, .3], [831, .74, .3], [880, .9, 1.1]], [[392, 0, .3], [494, .12, .3], [587, .24, .3], [784, .36, .45], [659, .6, .3], [740, .74, .3], [784, .9, 1.1]]], .07),
  xbullet: tune('xbullet', [[[523, 0, .3], [659, .11, .3], [784, .22, .3], [1047, .33, .5], [880, .62, .3], [988, .75, .3], [1047, .88, .3], [1319, 1.05, .6], [1047, 1.35, .5], [1568, 1.6, 1.3]], [[440, 0, .3], [554, .11, .3], [659, .22, .3], [880, .33, .5], [740, .62, .3], [831, .75, .3], [880, .88, .3], [1109, 1.05, .6], [880, 1.35, .5], [1319, 1.6, 1.3]]], .07),
  door: (c, o, t) => { hiss(c, o, t, .5, { freq: 700, slide: 1600, peak: .12 }); [659, 880, 740, 988].forEach((f, i) => bell(c, o, t + .1 + i * .2, f, .7)); },
  // On the road: a door letting out air, a step up, an engine pulling away, and a stop button of our own.
  'bus-door': (c, o, t) => { hiss(c, o, t, .7, { freq: 2600, slide: 900, peak: .12, attack: .03 }); tone(c, o, t + .55, 120, .12, { peak: .16, slide: 70 }); },
  footsteps: (c, o, t) => [0, .22].forEach(d => { tone(c, o, t + d, 120, .1, { peak: .22, slide: 75 }); hiss(c, o, t + d, .05, { freq: 800, peak: .05 }); }),
  'bus-go': (c, o, t) => { tone(c, o, t, 62, 1.9, { type: 'triangle', peak: .26, attack: .5, slide: 48 }); hiss(c, o, t, 2, { freq: 260, slide: 160, peak: .16, attack: .6 }); },
  'bus-button': (c, o, t) => [[988, 0], [740, .24]].forEach(([f, d]) => soft(c, o, t + d, f, .7, .2)),
  'cabin-ding': (c, o, t) => soft(c, o, t, 587, .5, .12),
  beep: (c, o, t) => tone(c, o, t, 1760, .1, { type: 'triangle', peak: .22 }),
  drop: (c, o, t) => { tone(c, o, t, 190, .14, { peak: .4, slide: 90 }); hiss(c, o, t, .07, { freq: 2400, peak: .1 }); },
  lift: (c, o, t) => tone(c, o, t, 330, .12, { peak: .22, slide: 560 }),
  coin: (c, o, t) => { bell(c, o, t, 2093, .3); bell(c, o, t + .06, 2637, .4); },
  till: (c, o, t) => { hiss(c, o, t, .12, { freq: 3000, peak: .16 }); bell(c, o, t + .1, 1319, .8); bell(c, o, t + .18, 1568, .9); },
  tap: (c, o, t) => { tone(c, o, t, 1175, .09, { type: 'triangle', peak: .2 }); tone(c, o, t + .11, 1568, .16, { type: 'triangle', peak: .2 }); },
  already: (c, o, t) => { tone(c, o, t, 466, .1, { type: 'triangle', peak: .2 }); tone(c, o, t + .15, 466, .16, { type: 'triangle', peak: .2 }); }, // scanned already: two level notes, where a fresh scan goes up
  good: (c, o, t) => { const [notes, gap] = CHEERS[cheer = (cheer + 1 + (Math.random() * (CHEERS.length - 1) | 0)) % CHEERS.length]; notes.forEach((f, i) => wood(c, o, t + i * gap, f, i === notes.length - 1 ? .7 : .4)); },
  jingle: (c, o, t) => TUNE_NEXT.forEach(([f, at, len]) => { bell(c, o, t + at, f, len); tone(c, o, t + at, f / 2, len, { peak: .08, attack: .02 }); }),
  oops: (c, o, t) => { tone(c, o, t, 311, .2, { peak: .22, type: 'triangle' }); tone(c, o, t + .17, 247, .3, { peak: .22, type: 'triangle' }); },
  leave: (c, o, t) => { hiss(c, o, t, .5, { freq: 3400, slide: 1600, peak: .05, attack: .1 }); hiss(c, o, t + .4, 2.4, { freq: 90, slide: 280, peak: .4, attack: .8 }); },
  arrive: (c, o, t) => { hiss(c, o, t, 2.4, { freq: 260, slide: 90, peak: .4, attack: .5 }); hiss(c, o, t + 1.7, .7, { freq: 3800, slide: 1800, peak: .06, attack: .2 }); },
  doors: (c, o, t) => { hiss(c, o, t, .55, { freq: 2600, slide: 900, peak: .16 }); tone(c, o, t + .5, 110, .12, { peak: .35 }); },
  melody: (c, o, t) => [784, 988, 1175, 988, 880, 1047, 1319, 1175].forEach((f, i) => bell(c, o, t + i * .19, f, .55)),
  steam: (c, o, t) => { tone(c, o, t, 120, 1.1, { type: 'triangle', peak: .14, attack: .1 }); [0, .2, .4].forEach(d => tone(c, o, t + 1.15 + d, 1976, .12, { peak: .16 })); },
  sale: (c, o, t) => [0, .24].forEach(d => { tone(c, o, t + d, 1480, .5, { peak: .14 }); tone(c, o, t + d, 2217, .35, { peak: .07 }); }),
  snooze: (c, o, t) => { hiss(c, o, t, .9, { freq: 380, slide: 240, peak: .16, attack: .4 }); hiss(c, o, t + 1.1, .8, { freq: 600, slide: 420, peak: .08, attack: .3 }); },
  win: (c, o, t) => [523, 659, 784, 1047].forEach((f, i) => { bell(c, o, t + i * .12, f, .8); tone(c, o, t + .5, f, 1.2, { peak: .07 }); }),
};
// Background noise: a steady bed plus little events now and then. [bed layers], [event, every s]
const loop = (c, to, { freq, q = .5, type = 'lowpass', level }) => { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = noiseBuf ||= noiseOf(c); n.loop = true; f.type = type; f.Q.value = q; f.frequency.value = freq; g.gain.value = level; n.connect(f).connect(g).connect(to); n.start(); return n; };
const hum = (c, to, freq, level) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = freq; g.gain.value = level; o.connect(g).connect(to); o.start(); return o; };
const TUNE = [523, 587, 659, 784, 880];
export const BEDS = {
  konbini: { bed: (c, o) => [hum(c, o, 100, .05), hum(c, o, 201, .015), loop(c, o, { freq: 420, level: .06 })], every: 2.6, event: (c, o, t) => (Math.random() < .3 ? tone(c, o, t, 1760, .07, { type: 'triangle', peak: .025 }) : [0, 1, 2].forEach(i => tone(c, o, t + i * .28, TUNE[Math.random() * 5 | 0], .5, { peak: .03 }))) },
  supa: { bed: (c, o) => [loop(c, o, { freq: 600, level: .08 }), loop(c, o, { freq: 300, q: 1.5, type: 'bandpass', level: .1 })], every: 1.5, event: (c, o, t) => [0, 1, 2, 3].forEach(i => tone(c, o, t + i * .19, TUNE[(i * 2 + (Math.random() * 3 | 0)) % 5] * 1.5, .25, { type: 'triangle', peak: .025 })) },
  platform: { bed: (c, o) => [loop(c, o, { freq: 240, level: .14 }), loop(c, o, { freq: 900, q: 2, type: 'bandpass', level: .025 })], every: 4, event: (c, o, t) => (Math.random() < .5 ? [0, .14, .4, .54].forEach(d => tone(c, o, t + d, 2600, .09, { peak: .02, slide: 3100 })) : hiss(c, o, t, 2, { freq: 200, peak: .1, attack: .8 })) },
  train: { bed: (c, o) => [loop(c, o, { freq: 160, level: .3 }), hum(c, o, 62, .05), loop(c, o, { freq: 1500, q: 1, type: 'bandpass', level: .012 })], every: 1.25, event: (c, o, t) => [0, .13].forEach(d => { tone(c, o, t + d, 95, .09, { peak: .22, slide: 60 }); hiss(c, o, t + d, .05, { freq: 900, peak: .05 }); }) },
  'bus-ride': { bed: (c, o) => [loop(c, o, { freq: 130, level: .26 }), hum(c, o, 54, .05), hum(c, o, 81, .02)], every: 3.4, event: (c, o, t) => { tone(c, o, t, 80, .16, { peak: .12, slide: 55 }); hiss(c, o, t, .12, { freq: 500, peak: .03 }); } },
  evening: { bed: (c, o) => [loop(c, o, { freq: 260, level: .07 })], every: 1.8, event: (c, o, t) => [0, .07, .14, .21].forEach(d => tone(c, o, t + d, 4100, .05, { peak: .012 })) },
};
function ready() {
  if (!effectsOn() || !begun()) return false;
  try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (!out) { ({ into: out, cap: even, low, end } = guard(ctx, LEVEL)); low.gain.value = talking ? UNDER : 1; } wake(); fetchClips(); return true; } catch { return false; }
}
// Recordings: [file, loudness, seconds to play, seconds to fade out, where to start]. Until one has loaded, or if it can't, the generated sound plays instead.
const CLIPS = { arrive: ['stop', .8, 6, 2.5, 4], leave: ['depart', .8, 12, 4], train: ['ride', .55] }, loaded = new Map();
function fetchClips() { for (const [file] of Object.values(CLIPS)) if (!loaded.has(file)) { loaded.set(file, null); fetch(`/sounds/${file}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).then(b => loaded.set(file, b)).catch(() => loaded.delete(file)); } }
function clip(name, to) {
  const [file, level, secs, fade, from = 0] = CLIPS[name] || [], b = loaded.get(file); if (!b) return null;
  const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime; s.buffer = b; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + .05); s.connect(g).connect(to); s.start(t, from);
  if (secs) { g.gain.setValueAtTime(level, t + secs - fade); g.gain.linearRampToValueAtTime(0, t + secs); s.stop(t + secs); } else { s.loop = true; s.loopStart = .06; s.loopEnd = b.duration - .06; }
  return s;
}
// Fades in and out rather than switching, because a sudden stop makes speakers thump.
let resting = 0;
const wake = () => { clearTimeout(resting); if (ctx.state === 'suspended') ctx.resume(); end.gain.cancelScheduledValues(ctx.currentTime); end.gain.setTargetAtTime(1, ctx.currentTime, .02); };
const rest = () => { end.gain.cancelScheduledValues(ctx.currentTime); end.gain.setTargetAtTime(0, ctx.currentTime, .02); clearTimeout(resting); resting = setTimeout(() => ctx.suspend(), 120); };
// The same sound again within a moment is skipped, and a new recording fades out the one before it.
// For a tune that's worked out as it goes, such as a guide melody. It passes through the same guard as everything else.
export const play = f => { if (ready()) f(ctx, out); };
export function sfx(name) {
  if (LIBRARY.has(name)) return void playFile(name);
  if (!Object.hasOwn(FX, name) || spared(name) || !ready()) return; const now = ctx.currentTime; if (now - (recent.get(name) ?? -1) < .09) return; recent.set(name, now);
  if (CLIPS[name] && loaded.get(CLIPS[name][0])) { for (const { s, g } of live) { g.gain.setTargetAtTime(0, now, .06); try { s.stop(now + .4); } catch {} } const g = ctx.createGain(); g.connect(out); const s = clip(name, g); live = [{ s, g }]; return; }
  FX[name](ctx, out, now + .01);
}
// The library: client/sounds/library/. Each file is fetched the first time it's wanted, or when a page says what it will need with prepare().
// A file that's damaged, or isn't the length it should be, is never played.
// These are levelled already, so they go straight to the ceiling. Browsers disagree about the part before it, and would each play them at a different loudness.
// Browsers also leave different amounts of silence at the start of an MP3, so from says where the sound itself begins.
const LOUD = .22, LEAD = .1, AT_ONCE = 4, LATE = 400, PITCHES = [1, .95, 1.05], files = new Map(); let playing = [];
function load(name) {
  if (!files.has(name)) { const f = { buffer: null }, s = LIBRARY.get(name), Off = window.OfflineAudioContext || window.webkitOfflineAudioContext; files.set(name, f);
    f.wait = fetch(`/sounds/library/${name}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Off(1, 1, 44100).decodeAudioData(b)).then(b => { const long = s.secs + (s.group === 'Background' ? LEAD * 2 : 0); if (Math.abs(b.duration - long) > .15 || b.getChannelData(0).some(v => !(Math.abs(v) < 1))) throw 0; const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .006) i++; f.from = Math.max(0, i / b.sampleRate - .002); return (f.buffer = b); }).catch(() => { files.delete(name); return null; }); }
  return files.get(name);
}
export const prepare = names => { if (effectsOn()) for (const n of names) if (LIBRARY.has(n) && !spared(n)) load(n); };
const fadeOut = (p, t = .05) => { const now = ctx.currentTime; p.g.gain.cancelScheduledValues(now); p.g.gain.setTargetAtTime(0, now, t / 3); try { p.s.stop(now + t * 2); } catch {} playing = playing.filter(x => x !== p); };
// The same sound never piles up: again within a moment is skipped, and after that the new one takes over from the old one. At most four are heard at once.
function playFile(name) {
  if (spared(name) || LIBRARY.get(name).group === 'Background' || !ready()) return; const now = ctx.currentTime; if (now - (recent.get(name) ?? -1) < .09) return; recent.set(name, now);
  const f = load(name); if (f.buffer) return start(name, f.buffer); const asked = Date.now(), here = globalThis.location?.hash;
  f.wait.then(b => { if (b && Date.now() - asked < LATE && !document.hidden && globalThis.location?.hash === here && effectsOn()) start(name, b); }); // too late is worse than not at all
}
function start(name, buffer) {
  const now = ctx.currentTime, s = ctx.createBufferSource(), g = ctx.createGain(), p = { name, s, g, at: now }; for (const x of playing.filter(x => x.name === name)) fadeOut(x); while (playing.length >= AT_ONCE) fadeOut(playing[0]);
  s.buffer = buffer; if (LIBRARY.get(name).vary) s.playbackRate.value = other(name, PITCHES); g.gain.value = LOUD; s.connect(g).connect(even); s.onended = () => { playing = playing.filter(x => x !== p); }; s.start(now, files.get(name)?.from || 0); playing.push(p);
}
// Going to another page ends what the last one was playing, but not the sound of the tap that led here.
globalThis.addEventListener?.('hashchange', () => { if (!ctx) return; for (const p of [...playing]) if (ctx.currentTime - p.at > .4) fadeOut(p, .2); if (bg?.library && ctx.currentTime - bg.at > .4) ambience(null); });
globalThis.addEventListener?.('pagehide', () => { if (ctx && end) rest(); });
// For lessons: says how long to wait before speaking, and never starts over a spoken line.
const LASTS = { good: 520, run1: 560, run2: 600, run3: 800, saved: 700, miss: 700, depart: 850, pass: 800, arrived: 1500, terminus: 2700, xrapid: 1200, xexpress: 1600, xlimited: 2000, xbullet: 2900 };
export const cue = name => { if (talking || !effectsOn() || spared(name)) return 0; sfx(name); return LASTS[name] || (LIBRARY.has(name) ? Math.round(Math.min(2, LIBRARY.get(name).secs) * 850) : 0); };
export function ambience(name) {
  if (bg) { const { g, nodes, timer } = bg; bg = null; clearInterval(timer); g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, .25); setTimeout(() => { nodes.forEach(n => { try { n.stop(); } catch {} }); g.disconnect(); }, 1500); }
  later = null; const known = LIBRARY.get(name)?.group === 'Background', b = Object.hasOwn(BEDS, name) && BEDS[name]; if (!b && !known || calm()) return; if (effectsOn() && !begun()) { later = name; return; } if (!ready()) return;
  if (known) return void around(name);
  const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, ctx.currentTime, 1.2); g.connect(out);
  const real = clip(name, g); if (real) { bg = { g, nodes: [real, name === 'train' && clip('leave', g)].filter(Boolean), timer: 0 }; return; }
  bg = { g, nodes: b.bed(ctx, g), timer: setInterval(() => ctx.state === 'running' && !document.hidden && b.event(ctx, g, ctx.currentTime + .05), b.every * 1000) };
}
// A background from the library. The file has a little of its end before its start, and of its start after its end, so it goes round without a gap in every browser.
function around(name) {
  const g = ctx.createGain(), me = bg = { g, nodes: [], timer: 0, library: true, at: ctx.currentTime }; g.gain.value = 0; g.connect(even);
  load(name).wait.then(b => { if (!b || bg !== me) return; const s = ctx.createBufferSource(); s.buffer = b; const at = (files.get(name)?.from || 0) + LEAD; s.loop = true; s.loopStart = at; s.loopEnd = at + LIBRARY.get(name).secs; s.connect(g); s.start(ctx.currentTime, at); me.nodes.push(s); g.gain.setTargetAtTime(LOUD, ctx.currentTime, 1.2); });
}
// Voices come first: everything else drops quickly when a line starts, and comes back slowly after it.
document.addEventListener('kk-voice', e => { talking = e.detail; if (low) { low.gain.cancelScheduledValues(ctx.currentTime); low.gain.setTargetAtTime(talking ? UNDER : 1, ctx.currentTime, talking ? .04 : .5); } });
document.addEventListener('visibilitychange', () => { if (!ctx || !end) return; if (document.hidden) rest(); else if (effectsOn()) wake(); });
// Renders a sound without playing it, so its loudness can be checked in silence.
// With whole set, it goes through the limiter too, as it does on its way to the speakers.
export async function measure(name, secs = 3, whole = false) {
  const c = new OfflineAudioContext(1, 44100 * secs, 44100), g = whole ? guard(c, LEVEL).into : c.createGain(); if (!whole) { g.gain.value = LEVEL; g.connect(c.destination); } const saved = noiseBuf; noiseBuf = null;
  if (FX[name]) FX[name](c, g, .01); else { BEDS[name].bed(c, g); for (let t = .1; t < secs; t += BEDS[name].every) BEDS[name].event(c, g, t); }
  const d = (await c.startRendering()).getChannelData(0); noiseBuf = saved; let peak = 0, sum = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; } return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4) };
}
// How loud the background is through the whole chain, with and without someone speaking, in dB. Silent, like measure().
export async function mix(name, talk, secs = 6) {
  const c = new OfflineAudioContext(1, 44100 * secs, 44100), g = guard(c, LEVEL); g.low.gain.value = talk ? UNDER : 1; const [file, level] = CLIPS[name] || []; const saved = noiseBuf; noiseBuf = null;
  if (file) { const s = c.createBufferSource(), v = c.createGain(); s.buffer = await c.decodeAudioData(await (await fetch(`/sounds/${file}.mp3`)).arrayBuffer()); v.gain.value = level; s.connect(v).connect(g.into); s.start(0, CLIPS[name][4] || 0); } else BEDS[name].bed(c, g.into);
  const d = (await c.startRendering()).getChannelData(0).subarray(44100); noiseBuf = saved; let sum = 0; for (const v of d) sum += v * v; return +(10 * Math.log10(sum / d.length)).toFixed(1);
}
