// The sounds Kakueki makes itself, from plain tones and noise. Nothing here copies a real station, shop, game or brand.
// Each one is drawn into a list of numbers, never played. scripts/sounds.js turns them into files. The noise is the same every time, so the files are too.
export const RATE = 44100;
const TAU = Math.PI * 2;
class Sheet {
  constructor(secs) { this.d = new Float32Array(Math.round(secs * RATE)); this.seed = 20270101; }
  rand() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 2147483648 - 1; }
  // How strong a note is at each moment: a soft rise, then a long fall that ends at nothing.
  env(x, len, attack) { const up = x < attack ? .5 - .5 * Math.cos(Math.PI * x / attack) : 1, end = Math.min(1, (len - x) / Math.min(.03, len / 4)); return up * Math.exp(-4.6 * Math.max(0, x - attack) / len) * Math.max(0, end); }
  tone(t, f, len, { peak = .3, attack = .008, to = f, vib = 0, rate = 6, hold = 0, h2 = 0, h3 = 0 } = {}) {
    let p = 0; const from = Math.round(t * RATE), n = Math.round(len * RATE);
    for (let i = 0; i < n && from + i < this.d.length; i++) { const x = i / RATE, k = x / len, hz = f * (to / f) ** k * (1 + vib * Math.sin(TAU * rate * x)); p += TAU * hz / RATE; const e = hold ? Math.min(1, x / attack) * Math.min(1, (len - x) / (len * (1 - hold))) : this.env(x, len, attack); this.d[from + i] += peak * e * (Math.sin(p) + h2 * Math.sin(2 * p) + h3 * Math.sin(3 * p)); }
    return this;
  }
  // Noise through a band: wide (low q) sounds like air or paper, narrow sounds like a whistle.
  air(t, len, freq, { peak = .2, attack = .02, to = freq, q = .8, hold = 0 } = {}) {
    let lo = 0, band = 0; const from = Math.round(t * RATE), n = Math.round(len * RATE);
    for (let i = 0; i < n && from + i < this.d.length; i++) { const x = i / RATE, hz = freq * (to / freq) ** (x / len), f = 2 * Math.sin(Math.PI * Math.min(hz, 9000) / RATE / 2); for (let j = 0; j < 2; j++) { lo += f * band; band += f * (this.rand() - lo - band / q); } const e = hold ? Math.min(1, x / attack) * Math.min(1, (len - x) / (len * (1 - hold))) : this.env(x, len, attack); this.d[from + i] += peak * e * band * .6; }
    return this;
  }
  bell(t, f, len = 1, peak = .24) { return this.tone(t, f, len, { peak, attack: .006 }).tone(t, f * 2, len * .6, { peak: peak * .3, attack: .006 }).tone(t, f * 3.01, len * .3, { peak: peak * .1, attack: .004 }); }
  soft(t, f, len, peak = .2) { return this.tone(t, f, len, { peak, attack: .025 }).tone(t, f * 2, len * .5, { peak: peak * .18, attack: .02 }); }
  wood(t, f, len = .35, peak = .3) { return this.tone(t, f, len, { peak, attack: .004 }).tone(t, f * 3.9, .07, { peak: peak * .2, attack: .003 }).air(t, .03, 1100, { peak: peak * .15, attack: .003 }); }
  box(t, f, len = 1, peak = .2) { return this.tone(t, f, len, { peak, attack: .004 }).tone(t, f * 2.76, len * .35, { peak: peak * .16, attack: .003 }).tone(t, f * 4, len * .2, { peak: peak * .06, attack: .003 }); }
  // A plucked string: a short burst of noise goes round and round, and loses a little each time.
  string(t, f, len = 1.2, { peak = .5, dull = .5, keep = .996 } = {}) {
    const n = Math.round(RATE / f), ring = Array.from({ length: n }, () => this.rand()), from = Math.round(t * RATE); for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) ring[i] = (ring[i] + ring[(i + 1) % n]) / 2;
    for (let i = 0; i < len * RATE && from + i < this.d.length; i++) { const a = ring[i % n], b = ring[(i + 1) % n]; ring[i % n] = keep * (a * (1 - dull) + b * dull); const x = i / RATE; this.d[from + i] += peak * a * Math.min(1, x / .002) * Math.min(1, (len - x) / .08); } return this;
  }
  // A soft piano key: a felt hammer, then strings that fade fast at first and slowly after. The high parts go first, and sit a hair sharp, as on a real string.
  piano(t, f, len = 1.5, peak = .3) { [1, .42, .2, .09, .04].forEach((a, i) => { const k = i + 1, hz = f * k * Math.sqrt(1 + .0004 * k * k); if (hz > 5000) return; this.tone(t, hz, len * .4 / k ** .5, { peak: peak * a * .55, attack: .005 }).tone(t, hz * 1.0006, len / k ** .6, { peak: peak * a * .45, attack: .007 }); }); return this.air(t, .035, 700, { peak: peak * .12, attack: .004 }); }
  drum(t, f, len = .5, peak = .5) { return this.tone(t, f * 1.5, len, { peak, attack: .004, to: f * .85 }).air(t, .05, 420, { peak: peak * .35, attack: .003 }); }
  clap(t, peak = .5) { for (const d of [0, .009, .019]) this.air(t + d, .05, 1250, { peak: peak * (d ? .7 : 1), attack: .002, q: 1.1 }); return this.air(t + .02, .16, 1000, { peak: peak * .35, attack: .004 }); }
  // A small character's voice: a round hum that bends.
  peep(t, f, to, len, peak = .22, vib = .012) { return this.tone(t, f, len, { to, peak, attack: .03, vib, rate: 9, h2: .22, h3: .06, hold: .45 }); }
  each(list, f) { list.forEach((x, i) => f.call(this, x, i)); return this; }
}
const sheet = (secs, draw) => () => { const s = new Sheet(secs); draw(s); return s.d; };
export const KIT = {
  // Interface
  'ui-tap': sheet(.14, s => s.tone(0, 587, .12, { to: 659, peak: .26, attack: .006 }).tone(0, 1174, .05, { peak: .05, attack: .004 })),
  'ui-back': sheet(.16, s => s.tone(0, 587, .14, { to: 494, peak: .26, attack: .006 })),
  'ui-open': sheet(.34, s => s.soft(0, 494, .18).soft(.08, 659, .24)),
  'ui-close': sheet(.34, s => s.soft(0, 659, .18).soft(.08, 494, .24)),
  'switch-on': sheet(.24, s => s.wood(0, 440, .1, .22).wood(.07, 659, .16, .26)),
  'switch-off': sheet(.24, s => s.wood(0, 659, .1, .22).wood(.07, 440, .16, .26)),
  'pick-up': sheet(.16, s => s.tone(0, 440, .14, { to: 740, peak: .26, attack: .01 })),
  'put-down': sheet(.2, s => s.tone(0, 440, .16, { to: 330, peak: .3, attack: .004 }).air(0, .05, 700, { peak: .14, attack: .003 })),
  snap: sheet(.26, s => s.wood(0, 523, .1, .28).wood(.045, 784, .2, .26)),
  'stamp-thud': sheet(.34, s => s.tone(0, 230, .18, { to: 150, peak: .5, attack: .004 }).air(0, .08, 700, { peak: .3, attack: .003 }).air(.19, .12, 1500, { peak: .07, attack: .03 })),
  'stamp-gold': sheet(1.2, s => s.tone(0, 230, .18, { to: 150, peak: .5, attack: .004 }).air(0, .08, 700, { peak: .3, attack: .003 }).each([784, 988, 1175, 1568], (f, i) => s.box(.2 + i * .09, f, .7, .15))),
  'camera-shutter': sheet(.3, s => s.air(0, .05, 1500, { peak: .4, attack: .003, q: 1.4 }).tone(0, 420, .05, { peak: .16, attack: .003 }).air(.1, .07, 1100, { peak: .36, attack: .004, q: 1.4 }).tone(.1, 330, .07, { peak: .18, attack: .003 })),
  // Feedback. A wrong answer is never a buzzer: it goes down a little and lifts again.
  right: sheet(.8, s => s.wood(0, 587, .3).wood(.09, 740, .3).wood(.18, 880, .5).box(.18, 1760, .5, .05)),
  nearly: sheet(.62, s => s.soft(0, 523, .3).soft(.15, 587, .42)),
  'try-again': sheet(.84, s => s.soft(0, 440, .28).soft(.16, 392, .28).soft(.32, 440, .48)),
  streak: sheet(.9, s => s.each([523, 587, 659, 784, 1047], (f, i) => s.wood(i * .07, f, i === 4 ? .5 : .26, .26))),
  finished: sheet(2, s => s.each([[392, 0], [523, .15], [659, .3], [587, .5], [784, .7]], ([f, t], i) => s.bell(t, f, i === 4 ? 1.2 : .6, .2).tone(t, f / 2, .6, { peak: .06, attack: .02 }))),
  unlocked: sheet(1.5, s => s.wood(0, 392, .12, .24).wood(.1, 523, .12, .24).each([784, 988, 1175], (f, i) => s.box(.26 + i * .1, f, .9, .18))),
  points: sheet(.5, s => s.box(0, 1047, .3, .2).box(.08, 1319, .4, .2)),
  sparkle: sheet(1.1, s => s.each([1047, 1319, 1175, 1568, 1397, 1760], (f, i) => s.box(i * .085, f, .6, .13 - i * .008))),
  'time-soon': sheet(1.1, s => s.soft(0, 587, .4, .2).soft(.3, 587, .6, .2)),
  'time-up': sheet(1.8, s => s.bell(0, 659, .9, .2).bell(.3, 523, .9, .2).bell(.6, 587, 1.2, .2)),
  // Konbini, shops and machines
  'door-konbini': sheet(1.6, s => s.air(0, .55, 700, { to: 1500, peak: .16, attack: .15 }).each([587, 784, 698, 880], (f, i) => s.bell(.12 + i * .19, f, .75, .2))),
  'door-auto': sheet(.9, s => s.air(0, .8, 500, { to: 1200, peak: .32, attack: .2 }).tone(.68, 180, .14, { to: 130, peak: .22, attack: .006 })),
  register: sheet(1.1, s => s.air(0, .12, 1400, { peak: .22, attack: .01 }).wood(.02, 330, .1, .2).box(.13, 1175, .8, .2).box(.2, 1480, .8, .16)),
  scan: sheet(.16, s => s.tone(0, 1175, .13, { peak: .26, attack: .008, hold: .6 })),
  basket: sheet(.34, s => s.tone(0, 300, .1, { to: 240, peak: .3, attack: .004 }).air(0, .1, 900, { peak: .25, attack: .005 }).air(.11, .09, 1300, { peak: .14, attack: .008 }).tone(.12, 360, .08, { peak: .12, attack: .004 })),
  'machine-button': sheet(.2, s => s.tone(0, 880, .16, { peak: .22, attack: .008, hold: .5 }).air(0, .03, 1000, { peak: .1, attack: .003 })),
  'machine-done': sheet(1, s => s.each([0, .24, .48], t => s.tone(t, 988, .17, { peak: .2, attack: .012, hold: .5, h2: .08 }))),
  vending: sheet(1.1, s => s.tone(0, 880, .12, { peak: .16, attack: .008, hold: .5 }).tone(.3, 210, .16, { to: 130, peak: .5, attack: .004 }).air(.3, .1, 600, { peak: .3, attack: .004 }).tone(.5, 260, .12, { to: 170, peak: .36, attack: .004 }).air(.5, .08, 800, { peak: .2, attack: .004 }).tone(.64, 240, .1, { to: 180, peak: .2, attack: .004 })),
  microwave: sheet(1.7, s => s.tone(0, 147, .9, { peak: .14, attack: .12, hold: .8, h2: .5, h3: .2 }).air(0, .9, 320, { peak: .12, attack: .15, hold: .8 }).box(1, 1319, .7, .26)),
  'lift-ding': sheet(1.5, s => s.bell(0, 784, 1, .22).bell(.3, 659, 1.2, .2)),
  // Kitchen and water
  kettle: sheet(1.9, s => s.air(0, 1.8, 900, { to: 1700, peak: .2, attack: .5, hold: .7 }).tone(.6, 740, 1.2, { to: 1175, peak: .12, attack: .4, vib: .01, hold: .7 })),
  'water-drops': sheet(1.1, s => s.each([[0, 587], [.24, 740], [.34, 659], [.62, 880], [.8, 698]], ([t, f]) => s.tone(t, f, .12, { to: f * 1.9, peak: .24, attack: .006 }))),
  slurp: sheet(1, s => s.each([0, .48], t => s.air(t, .42, 600, { to: 1900, peak: .3, attack: .1, q: 2.5, hold: .6 }).tone(t + .36, 520, .07, { to: 900, peak: .12, attack: .006 }))),
  'bath-bucket': sheet(1.5, s => { s.tone(0, 392, .3, { to: 360, peak: .46, attack: .003 }).tone(0, 1010, .09, { peak: .14, attack: .003 }).air(0, .04, 1000, { peak: .2, attack: .003 }); for (let i = 1; i < 6; i++) s.tone(i * .11, 385, .4, { peak: .15 / i, attack: .03 }); }),
  // Home
  doorbell: sheet(1.7, s => s.bell(0, 740, 1, .22).bell(.42, 587, 1.25, .22)),
  'phone-ring': sheet(1.9, s => s.each([0, .9], t => { for (let i = 0; i < 6; i++) s.box(t + i * .085, i % 2 ? 784 : 988, .28, .16); })),
  'phone-buzz': sheet(1.2, s => s.each([0, .6], t => s.tone(t, 165, .42, { peak: .26, attack: .03, hold: .85, h2: .5, h3: .3 }).air(t, .42, 380, { peak: .07, attack: .03, hold: .85 }))),
  'clock-strike': sheet(3, s => s.each([0, 1.05], t => s.bell(t, 392, 1.8, .26).tone(t, 196, 1.5, { peak: .12, attack: .01 }))),
  'umbrella-open': sheet(.6, s => s.air(0, .2, 500, { to: 1500, peak: .36, attack: .09 }).air(.18, .22, 800, { to: 420, peak: .6, attack: .012 }).tone(.18, 210, .13, { to: 150, peak: .3, attack: .005 })),
  // Town, school and shrine
  'school-bell': sheet(4.9, s => s.each([[659, 0], [523, .5], [587, 1], [392, 1.5], [392, 2.35], [587, 2.85], [659, 3.35], [523, 3.85]], ([f, t]) => s.bell(t, f, 1.05, .18).tone(t, f / 2, .9, { peak: .05, attack: .01 }))),
  crossing: sheet(2.5, s => { for (let i = 0; i < 6; i++) s.bell(i * .4, i % 2 ? 622 : 698, .42, .22); }),
  crosswalk: sheet(1.7, s => s.each([0, .8], t => s.tone(t, 1047, .1, { to: 1319, peak: .2, attack: .015 }).tone(t + .13, 1397, .3, { to: 932, peak: .22, attack: .02 }))),
  'temple-bell': sheet(4, s => s.tone(0, 165, 3.9, { peak: .36, attack: .012 }).tone(0, 166.3, 3.9, { peak: .24, attack: .012 }).tone(0, 392, 2.2, { peak: .15, attack: .008 }).tone(0, 533, 1.4, { peak: .09, attack: .006 }).tone(0, 880, .5, { peak: .05, attack: .004 }).air(0, .05, 400, { peak: .25, attack: .004 })),
  'shrine-bell': sheet(1.5, s => { for (let i = 0; i < 13; i++) { const f = [1175, 1397, 1245, 1568][i % 4]; s.tone(i * .075 + (i % 3) * .012, f, .22, { peak: .1 - i * .004, attack: .005 }).tone(i * .075, f * 1.52, .09, { peak: .03, attack: .004 }); } }),
  'clap-twice': sheet(.95, s => s.clap(0).clap(.55)),
  taiko: sheet(1.5, s => s.drum(0, 130, .5, .55).drum(.36, 130, .4, .42).drum(.54, 130, .4, .42).drum(.72, 165, .7, .55)),
  'festival-flute': sheet(2, s => s.each([[784, 0, .28], [880, .24, .2], [1047, .42, .4], [880, .8, .2], [784, .98, .2], [659, 1.16, .2], [784, 1.34, .6]], ([f, t, l]) => s.tone(t, f, l, { peak: .2, attack: .035, vib: .008, rate: 6.5, hold: .6, h2: .12 }).air(t, l, f * 1.5, { peak: .05, attack: .03, q: 3, hold: .6 }))),
  'wind-chime': sheet(1.9, s => s.each([[0, 1568], [.34, 1760], [.52, 1568]], ([t, f]) => s.tone(t, f, 1.2, { peak: .17, attack: .005 }).tone(t, f * 1.006, 1.2, { peak: .08, attack: .005 }).tone(t, f * 2.4, .25, { peak: .02, attack: .004 }))),
  bamboo: sheet(1.5, s => s.air(0, .8, 700, { to: 1500, peak: .16, attack: .25 }).tone(.95, 440, .2, { to: 392, peak: .5, attack: .003 }).tone(.95, 1180, .06, { peak: .12, attack: .003 }).tone(1.06, 400, .22, { peak: .1, attack: .02 })),
  // Vehicles
  'bus-go': sheet(2.4, s => s.tone(0, 131, 2.3, { to: 196, peak: .2, attack: .4, hold: .5, h2: .6, h3: .3, vib: .01, rate: 11 }).air(0, 2.3, 260, { to: 480, peak: .34, attack: .6, hold: .5 })),
  'bus-door': sheet(1, s => s.air(0, .6, 1900, { to: 800, peak: .36, attack: .03 }).tone(.62, 190, .16, { to: 130, peak: .36, attack: .005 }).air(.62, .08, 500, { peak: .2, attack: .004 })),
  'bus-button': sheet(1, s => s.bell(0, 880, .6, .2).bell(.2, 698, .75, .2)),
  'tram-bell': sheet(1.5, s => s.bell(0, 880, .8, .24).bell(.28, 880, 1.1, .24)),
  'bike-bell': sheet(1.2, s => s.each([0, .1, .44, .54], t => s.box(t, 1480, .5, .17).box(t + .02, 1568, .4, .07))),
  'car-pass': sheet(1.7, s => s.air(0, 1.6, 620, { to: 360, peak: .5, attack: .6, hold: .45 }).tone(0, 196, 1.6, { to: 147, peak: .1, attack: .6, hold: .45, h2: .4 })),
  plane: sheet(2.8, s => s.air(0, 2.7, 320, { to: 950, peak: .48, attack: 1, hold: .55 }).tone(0, 294, 2.7, { to: 587, peak: .05, attack: 1, hold: .55 })),
  'cabin-ding': sheet(1.3, s => s.soft(0, 587, 1.1, .24).tone(0, 880, .8, { peak: .06, attack: .02 })),
  'ferry-horn': sheet(1.8, s => s.tone(0, 175, 1.7, { peak: .2, attack: .25, hold: .7, h2: .5, h3: .25 }).tone(0, 220, 1.7, { peak: .14, attack: .25, hold: .7, h2: .4 })),
  'train-toy': sheet(1.6, s => s.each([0, .13, .5, .63, 1, 1.13], t => s.tone(t, 220, .1, { to: 165, peak: .4, attack: .004 }).air(t, .05, 800, { peak: .2, attack: .004 }))),
  // Characters
  'char-hello': sheet(.6, s => s.peep(0, 587, 784, .18).peep(.22, 880, 698, .28)),
  'char-happy': sheet(.66, s => s.peep(0, 659, 880, .13).peep(.16, 740, 988, .13).peep(.32, 880, 1245, .26)),
  'char-surprised': sheet(.42, s => s.peep(0, 523, 1245, .22, .24).peep(.24, 1245, 1109, .12, .14)),
  'char-puzzled': sheet(.8, s => s.peep(0, 494, 440, .26).peep(.34, 466, 740, .38, .22, .03)),
  'char-giggle': sheet(.9, s => s.each([988, 1047, 932, 988, 880, 831], (f, i) => s.peep(i * .125, f, f * .86, .095, .22 - i * .015))),
  'char-aww': sheet(.9, s => s.peep(0, 784, 523, .78, .22, .02)),
  'char-sleepy': sheet(1.7, s => s.tone(0, 392, .7, { to: 523, peak: .14, attack: .25, hold: .6, h2: .15 }).tone(.72, 523, .8, { to: 294, peak: .14, attack: .05, hold: .3, h2: .15 }).air(.7, .8, 700, { to: 420, peak: .1, attack: .1 })),
  'char-nod': sheet(.5, s => s.peep(0, 523, 494, .14, .2).peep(.2, 587, 698, .2, .22)),
  'robot-beep': sheet(.7, s => s.each([784, 1047, 880, 1175], (f, i) => s.tone(i * .14, f, .1, { peak: .2, attack: .008, hold: .6, h2: .1, h3: .12 }))),
  'cat-meow': sheet(.75, s => { s.tone(0, 587, .26, { to: 932, peak: .2, attack: .06, hold: .9, h2: .45, h3: .3, vib: .008 }).tone(.24, 932, .42, { to: 622, peak: .22, attack: .04, hold: .3, h2: .4, h3: .22, vib: .012 }); }),
  heartbeat: sheet(1.5, s => s.each([0, .8], t => s.tone(t, 190, .16, { to: 130, peak: .5, attack: .012 }).tone(t + .2, 160, .2, { to: 120, peak: .36, attack: .012 }))),
  // Comedy and play
  pop: sheet(.16, s => s.tone(0, 330, .12, { to: 880, peak: .4, attack: .005 })),
  boing: sheet(.9, s => s.tone(0, 220, .8, { to: 440, peak: .36, attack: .008, vib: .16, rate: 13, h2: .25 })),
  whoosh: sheet(.6, s => s.air(0, .55, 450, { to: 1500, peak: .55, attack: .25, hold: .5 })),
  'slide-up': sheet(.8, s => s.tone(0, 440, .7, { to: 1319, peak: .24, attack: .04, vib: .01, hold: .8 }).air(0, .7, 1200, { peak: .03, attack: .05, hold: .8 })),
  'slide-down': sheet(.8, s => s.tone(0, 1319, .7, { to: 392, peak: .24, attack: .04, vib: .01, hold: .8 }).air(0, .7, 1200, { peak: .03, attack: .05, hold: .8 })),
  'drum-roll': sheet(1.8, s => { for (let i = 0; i < 30; i++) s.tone(i * .05, 220, .07, { to: 180, peak: .12 + i * .007, attack: .004 }).air(i * .05, .06, 900, { peak: .1 + i * .006, attack: .004 }); s.drum(1.52, 150, .25, .5); }),
  rimshot: sheet(.95, s => s.wood(0, 392, .12, .34).wood(.15, 330, .12, .34).air(.34, .5, 2400, { to: 1700, peak: .22, attack: .006 }).tone(.34, 220, .12, { peak: .2, attack: .004 })),
  'sad-sting': sheet(1.9, s => s.each([[466, 0, .3], [440, .32, .3], [415, .64, .3], [392, .96, .85]], ([f, t, l], i) => s.tone(t, f, l, { peak: .2, attack: .03, hold: .6, h2: .35, h3: .15, vib: i === 3 ? .025 : 0, rate: 5 }))),
  'record-scratch': sheet(.55, s => s.air(0, .2, 600, { to: 1800, peak: .6, attack: .03, q: 2, hold: .7 }).air(.2, .28, 1700, { to: 420, peak: .6, attack: .02, q: 2, hold: .5 })),
  spin: sheet(1.5, s => { s.air(0, 1.4, 800, { to: 350, peak: .24, attack: .1, q: 2.5 }); let t = 0; for (let i = 0; i < 14; i++) { s.tone(t, 587, .04, { peak: .2 - i * .01, attack: .004 }); t += .055 + i * .006; } }),
  whistle: sheet(.9, s => s.each([[0, .18], [.28, .5]], ([t, l]) => s.tone(t, 1480, l, { peak: .14, attack: .03, hold: .7 }).tone(t, 1510, l, { peak: .1, attack: .03, hold: .7 }))),
  cricket: sheet(1.3, s => s.each([0, .5, 1], t => { for (let i = 0; i < 4; i++) s.tone(t + i * .055, 2637, .045, { peak: .12, attack: .008 }); })),
  // Music
  koto: sheet(2.5, s => s.each([294, 311, 392, 440, 466, 440, 392], (f, i) => s.string(i * .2, f, 1.25, { peak: .42, keep: .997 }))),
  shamisen: sheet(1.5, s => s.each([294, 392, 440, 392, 294], (f, i) => s.string(i * .2, f, .6, { peak: .5, dull: .35, keep: .988 }).air(i * .2, .03, 1300, { peak: .2, attack: .002 }))),
  // A lullaby on a shamisen, for the N3 series: the old tune, the new one and how it ends.
  lullaby: sheet(5, s => s.each([294, 392, 494, 440, 392, 330, 294, 392, 440, 494], (f, i) => s.string(i * .42, f, 1.2, { peak: .45, dull: .5, keep: .996 }))),
  'lullaby-new': sheet(3.4, s => s.each([523, 494, 440, 587, 784], (f, i) => s.string(i * .46, f, 1.4, { peak: .45, dull: .5, keep: .996 }))),
  'lullaby-end': sheet(3.6, s => s.each([440, 392, 330, 294, 196], (f, i) => s.string(i * .5, f, 1.5, { peak: .45, dull: .5, keep: .996 }))),
  // The piano in the station, for the N2 series. The tune stops on the note that leads home, and the end plays that note again and then the last one.
  'piano-note': sheet(1.8, s => s.piano(0, 440, 1.75, .34)),
  'piano-tune': sheet(4.98, s => s.each([[440, 0], [523.25, 1], [587.33, 1.5], [523.25, 2], [440, 3], [349.23, 4], [392, 4.5], [440, 5], [466.16, 6], [440, 7], [392, 7.5], [329.63, 8]], ([f, b], i) => s.piano(b * .42, f, i === 11 ? 1.6 : 1.35, .32)).each([[174.61, 0], [261.63, .5], [220, 2], [293.66, 2.5], [174.61, 4], [233.08, 5.5], [196, 6], [293.66, 6.5], [261.63, 8]], ([f, b]) => s.piano(b * .42, f, 1.4, .13))),
  'piano-end': sheet(3, s => s.piano(0, 329.63, 1.1, .32).piano(0, 261.63, 1, .12).piano(.52, 349.23, 2.4, .34).each([174.61, 220, 261.63], (f, i) => s.piano(.52 + i * .018, f, 2.3, .13))),
  // An empty stomach: a low, wobbling rumble that climbs, sinks and bubbles once more. High enough for a phone's speaker.
  'stomach-growl': sheet(1.7, s => { s.tone(0, 128, .75, { to: 205, peak: .24, attack: .12, vib: .09, rate: 17, hold: .55, h2: .6, h3: .45 }).tone(.55, 200, .7, { to: 115, peak: .22, attack: .08, vib: .12, rate: 13, hold: .4, h2: .6, h3: .45 }).tone(1.26, 150, .34, { to: 240, peak: .14, attack: .05, vib: .1, rate: 19, hold: .4, h2: .5, h3: .3 }); s.air(.05, 1.15, 420, { to: 320, peak: .16, attack: .15, q: 2, hold: .5 }); }),
  // Wings: five beats, each a soft push of air and a brush of feathers, a little faster as the bird gets going.
  'wing-flaps': sheet(1.5, s => s.each([0, .3, .57, .82, 1.06], (t, i) => s.air(t, .2, 330, { to: 190, peak: .5 - i * .05, attack: .05, q: .9 }).air(t + .03, .1, 1900, { to: 1100, peak: .1, attack: .025, q: .7 }).tone(t, 105, .11, { to: 70, peak: .12, attack: .02 }))),
  flute: sheet(2, s => s.each([[587, 0, .5], [659, .44, .3], [784, .7, .5], [659, 1.14, .75]], ([f, t, l]) => s.tone(t, f, l, { peak: .2, attack: .07, vib: .008, rate: 5, hold: .6, h2: .1 }).air(t, l, f * 1.5, { peak: .05, attack: .06, q: 3, hold: .6 }))),
  'music-box': sheet(2.5, s => s.each([784, 988, 880, 1175, 988, 1319, 1175], (f, i) => s.box(i * .22, f, 1.05, .19))),
  ding: sheet(1.3, s => s.box(0, 1175, 1.2, .26)),
  'tune-platform': sheet(2.5, s => s.each([[659, 0], [587, .2], [784, .4], [698, .68], [880, .88], [784, 1.16]], ([f, t], i) => s.bell(t, f, i === 5 ? 1.25 : .7, .18).tone(t, f / 2, .5, { peak: .04, attack: .02 }))),
};
// A festival nearby: soft drums and a flute, to put over the sound of a crowd. It goes round without a seam.
export const FESTIVAL = sheet(12, s => { for (let b = 0; b < 3; b++) { const t = b * 4; for (const d of [0, .75, 1, 1.5, 2, 2.75, 3, 3.25, 3.5]) s.drum(t + d, d % 1 ? 165 : 130, .4, .3); [[784, 0], [880, .5], [1047, 1], [880, 1.5], [784, 2], [659, 2.5], [587, 3]].forEach(([f, d], i) => s.tone(t + d + .02, b === 1 ? f * 1.1225 : f, i === 6 ? .8 : .42, { peak: .08, attack: .05, vib: .01, hold: .6, h2: .12 })); } });
