// Every hand in the app: how the joints bend, where the hands are, and where you're looking from.
// "front" is what someone facing that person sees. "own" is what the person sees looking at their own hand.
import { bend, place, solve, add, sub, dot, cross, unit, spin } from './model.js';
const FLAT = { index: [3, 4, 2, -2.2], middle: [2, 4, 2, .2], ring: [3, 5, 2, 2.6], pinky: [5, 7, 3, 4], thumb: [33, 14, -30, 6, 4] };
const SPREAD = { index: [2, 4, 2, 10], middle: [0, 4, 2, 1], ring: [2, 5, 2, -9], pinky: [4, 7, 3, -21], thumb: [50, 12, -30, 2, 0] };
const IN = { index: [89, 99, 56, 0], middle: [90, 101, 56, 0], ring: [91, 101, 56, 0], pinky: [92, 97, 52, 0] }, OVER = { index: [74, 88, 50, 0], middle: [74, 90, 50, 0], ring: [74, 92, 52, 0], pinky: [76, 92, 52, 0] };
const mid = (a, b, t = .5) => a.map((v, i) => v + (b[i] - v) * t), far = (a, b) => dot(sub(a, b), sub(a, b));
// The thumb lying across the front of a bent finger, tip at the given share of that finger's middle bone.
const across = (pose, f, x = 0, t = .45, y = 0) => solve({ ...pose, thumb: [25, 45, 40, 35, 35] }, ['thumb'], h => { const at = mid(h.joints[f][1], h.joints[f][2], t), want = add(at, [x, y, 1.85]); return far(h.joints.thumb[3], want) + (1 + h.frames.thumb[2].pad[2]) * .6; });
// Thumb and a fingertip meeting, pad to pad.
const meet = (pose, f = 'index', gap = 0) => solve(pose, ['thumb', f], h => { const a = h.joints.thumb[3], b = h.joints[f][3], d = Math.sqrt(far(a, b)); return (d - 1.72 - gap) ** 2 * 4 + (1 + dot(h.frames.thumb[2].pad, h.frames[f][2].pad)) * 1.2 + (h.joints[f][1][0] - h.joints.thumb[1][0] + 3) ** 2 * .02; });
const tucked = pose => solve({ ...pose, thumb: [6, 34, 30, 40, 35] }, ['thumb'], h => far(h.joints.thumb[3], [-.9, 6.9, 2.55]) + (1 + h.frames.thumb[2].pad[2]) * .8);
// The OK ring. Thumb and index finger meet pad to pad, and every joint on the way round is about as far from the middle as the others, so it reads as a circle. The other three fan out, so each has a tip of its own.
const loop = h => [h.joints.index[0], h.joints.index[1], h.joints.index[2], mid(h.joints.index[3], h.joints.thumb[3]), h.joints.thumb[2], h.joints.thumb[1]];
const facing = l => { const n = l.reduce((t, p, i) => add(t, cross(p, l[(i + 1) % l.length])), [0, 0, 0]), u = unit(n); return u[0] < 0 ? u.map(v => -v) : u; };
const ring = () => solve({ index: [44, 56, 30, 3], middle: [28, 18, 8, 3], ring: [2, 10, 6, -4], pinky: [-22, 9, 5, -12], thumb: [46, 50, 50, 22, 26] }, ['thumb', 'index'], h => { const f = h.frames.index[2], l = loop(h), n = facing(l), c = l.reduce((t, p) => add(t, p, 1 / l.length), [0, 0, 0]), q = l.map(p => Math.sqrt(far(p, c))), m = q.reduce((a, b) => a + b) / q.length;
  return (Math.sqrt(far(h.joints.thumb[3], h.joints.index[3])) - 1.76) ** 2 * 12 + (1 + dot(h.frames.thumb[2].pad, f.pad)) * .8 + q.reduce((t, v) => t + (v - m) ** 2, 0) * 2 + l.reduce((t, p) => t + dot(sub(p, c), n) ** 2, 0) * .5; });
// How far to walk round the hand to see the ring open and the palm with all three other fingers. Straight through the ring, the fingers hide one another.
const OPEN = 68;
const open1 = { index: [3, 4, 2, 7], middle: [2, 4, 2, 1], ring: [3, 5, 2, -7], pinky: [5, 7, 3, -16] };


// Each is worked out once, when it's first asked for.
const MAKE = {
  flat: () => FLAT, spread: () => SPREAD, ring, fist: () => across(IN, 'middle', -.7, .75), point: () => across({ ...IN, index: [3, 5, 3, 1] }, 'middle', .4), peace: () => across({ ...IN, index: [1, 4, 2, 11], middle: [0, 4, 2, -8] }, 'ring', .6),
  two: () => across({ ...IN, index: [1, 4, 2, 5], middle: [0, 4, 2, -3] }, 'ring', .6), three: () => across({ ...SPREAD, index: [2, 4, 2, 9], middle: [0, 4, 2, 0], ring: [3, 6, 3, -9], pinky: [80, 92, 45, 4] }, 'pinky', .9, .6),
  pinky: () => across({ ...IN, pinky: [2, 6, 3, -12] }, 'middle', -.7, .75), thumb: () => ({ ...IN, thumb: [62, 4, -25, -10, -14] }), four: () => tucked({ ...SPREAD, index: [2, 4, 2, 8] }),
  in1: () => tucked(open1), in2: () => tucked({ ...open1, index: OVER.index }), in3: () => tucked({ ...open1, index: OVER.index, middle: OVER.middle }), in4: () => tucked({ ...OVER, pinky: [5, 9, 4, -8] }), in5: () => tucked(OVER),
  cup: () => meet({ index: [40, 48, 26, 2], middle: [52, 62, 34, 0], ring: [60, 72, 40, 0], pinky: [64, 76, 42, 0], thumb: [38, 48, 45, 8, 12] }, 'index', 2.6),
  hook: () => across({ ...IN, pinky: [0, 58, 46, -25] }, 'middle', -.7, .75),
  hold: () => meet({ index: [52, 44, 22, 2], middle: [56, 46, 24, 0], ring: [60, 48, 24, 0], pinky: [64, 48, 24, 0], thumb: [34, 50, 45, 6, 14] }, 'index', .28),
  relaxed: () => ({ index: [10, 12, 6, 2], middle: [14, 14, 7, 0], ring: [18, 16, 8, -2], pinky: [22, 18, 9, -5], thumb: [30, 18, -20, 8, 8] }),
};
const made = {}; export const pose = k => (made[k] ??= MAKE[k]()); export const POSE_NAMES = Object.keys(MAKE);
const W = (name, flex = 0, dev = 0, more = {}) => ({ ...pose(name), ...more, wrist: [flex, dev] }), BACK = ['y', 180], HIGH = [BACK, ['x', 24]]; // HIGH: the back of a fist from a little above, where its knuckles show
const hand = (q, o = {}) => place(bend(typeof q === 'string' ? W(q) : q, o), { hold: 'arm', ...o }), one = (q, view = [], o = {}) => ({ hands: [hand(q, o)], cam: view });
const curl = (m, p, d, more = {}) => ({ index: [m, p, d, 2], middle: [m + 1, p + 2, d, 0], ring: [m + 3, p + 3, d, -1], pinky: [m + 5, p + 4, d, -4], thumb: [26, 20, -15, 8, 8], ...more });
// Held out to the left of the picture with the palm down and the thumb nearest you.
const DOWN = [['z', 90], ['x', 90]], UP = [['z', 90], ['x', -90]], BLADE = [['y', 90]];
const flap = [[-14, 4, 6, 3], [14, 20, 14, 6], [30, 34, 24, 10]], OWN = [['y', 14], ['x', 70]];
// Each finger bends a little more than the one before it, so they can be told apart, and the thumb stays clear of them.
const fan = (m, p, d) => ({ index: [m, p, d, 4], middle: [m + 4, p + 2, d, 1], ring: [m + 10, p + 3, d, -3], pinky: [m + 16, p + 4, d, -8], thumb: [36, 14, -15, 6, 6] });
const pray = (gap, flex = -58) => [hand(W('flat', flex, 0, { thumb: [14, 10, -10, 4, 4] }), { hold: '', turn: BLADE, at: [-gap, 0, 0] }), hand(W('flat', flex, 0, { thumb: [14, 10, -10, 4, 4] }), { hold: '', side: 'L', turn: [['y', -90]], at: [gap, 0, 0] })];
const box = (c, half, moves, round = .06) => ({ c: spin(c, moves), axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(a => spin(a, moves)), half, round });

// A drawing is one scene, or several: one for each step of a movement.
export const SHOTS = {
  'ring front': () => [{ ...one('ring', [['y', OPEN]]), plainPalm: true }], 'ring own': () => [one('ring', [['y', OPEN + 180]])], 'money front': () => [{ ...one('ring', [['x', 22]], { turn: UP }), plainPalm: true }],
  'flat front': () => [one('flat')], 'flat back': () => [one('flat', [BACK])], 'spread front': () => [one('spread')], 'spread back': () => [one('spread', [BACK])],
  'fist front': () => [one('fist')], 'fist back': () => [one('fist', HIGH)], 'peace front': () => [one('peace')], 'peace back': () => [one('peace', HIGH)], 'pinky front': () => [one('pinky')], 'pinky back': () => [one('pinky', HIGH)],
  'show1 front': () => [one('point')], 'show2 front': () => [one('two')], 'show3 front': () => [one('three')], 'show4 front': () => [one('four')], 'show1 back': () => [one('point', HIGH)],
  'show6 front': () => [{ hands: [hand('spread', { side: 'L' }), hand('point', { turn: [['y', 180], ['z', -66], ['x', -10]], at: [-11.3, -2.6, 3.1] })], cam: [] }],
  'thumb up': () => [one('thumb', [], { turn: [['z', 90]] })], 'thumb down': () => [one('thumb', [], { side: 'L', turn: [['z', 90]] })],
  ...Object.fromEntries([1, 2, 3, 4, 5].flatMap(n => [[`in${n} own`, () => [one('in' + n)]], [`in${n} front`, () => [one('in' + n, [BACK])]]])),
  'beckon side': () => flap.map(([w, m, p, d]) => one({ ...fan(m, p, d), wrist: [w, 0] }, [['y', 38], ['x', 14]], { turn: DOWN })),
  'beckon front': () => flap.map(([w, m, p, d]) => one({ ...curl(m, p, d), wrist: [w, 0] }, [['x', 40]], { turn: [['x', 90]] })),
  'beckon own': () => [[-14, 4, 6, 3], [2, 22, 16, 8], [6, 36, 32, 16]].map(([w, m, p, d]) => one({ ...curl(m, p, d, { thumb: [40, 10, -20, 6, 6] }), wrist: [w, 0] }, OWN, { turn: [['x', 90], BACK] })),
  'come side': () => [[-6, 6, 8, 4], [4, 48, 52, 28]].map(([w, m, p, d]) => one({ ...curl(m, p, d), wrist: [w, 0] }, [['y', 12], ['x', 12]], { side: 'L', turn: [['z', -90], ['x', -90], ['y', 0]] })),
  'self side': () => [one('point', [], { turn: [['z', 90]] })],
  'no front': () => [-20, 0, 20].map(a => one('flat', [['y', -18]], { turn: [...BLADE, ['z', a]] })), 'no own': () => [-20, 0, 20].map(a => one('flat', [['y', 162]], { turn: [...BLADE, ['z', a]] })),
  'cut side': () => [14, -12].map(a => one(W('flat', 0, 0, { thumb: [16, 10, -10, 4, 4] }), [['y', -14], ['x', 10]], { turn: [['z', 90 - a]] })),
  'pray front': () => [{ hands: pray(1.15), cam: [] }], 'pray turned': () => [{ hands: pray(1.15), cam: [['y', -42]] }], 'pray own': () => [{ hands: pray(1.15), cam: [BACK, ['x', 12]] }], 'sorry front': () => [one('flat', [['y', -18]], { turn: BLADE })],
  'quiet side': () => [one('point', [['y', 135]])],
  'drink side': () => [0, 34].map(a => one('cup', [['y', -75]], { turn: [['x', -a]] })),
  'cross front': () => [{ hands: [hand('point', { turn: [BACK, ['z', -42]], at: [-6.9, 0, 0] }), hand('point', { side: 'L', turn: [BACK, ['z', 42]], at: [6.9, 0, 1.95] })], cam: [] }],
  'promise front': () => [{ hands: promise(), cam: [['x', 30]] }],
  'flatter front': () => [-1, 1].map(s => ({ hands: [hand(W('flat'), { side: 'L', turn: [['z', -90], ['x', -74]], at: [-7, 0, 0] }), hand('fist', { turn: [['z', 90], ['y', 22]], at: [6.4 + s * 1.2, 5.6, 1.2 - s * .6] })], cam: [['x', 16]] })),
  'give front': () => [give([BACK, ['x', 34]])], 'give own': () => [give([['x', 50]])],
};
// Two right hands, one from each person, facing each other. The little fingers cross, and each bends over the other.
function promise(lean = 5, deep = .84) {
  const q = bend(W('hook'), { arm: 5.2, sleeve: 2.6 }), on = mid(q.joints.pinky[0], q.joints.pinky[1], .95), put = (turn, z) => { const o = { turn, hold: 'arm' }, p = place(q, o).P(on); return place(q, { ...o, at: sub([0, 0, z], p) }); };
  const A = [BACK, ['z', -lean]]; return [put(A, deep), put([...A, ['y', 180]], -deep)];
}
// Both hands on one card, each holding a corner between thumb and fingers: thumbs on top, the rest underneath.
function give(cam) {
  const q = W('hold', -12), h = bend(q), m = mid(h.pads.thumb, h.pads.index), n = sub(h.pads.thumb, h.pads.index), roll = s => { let best = [-2, 0]; for (let a = -90; a <= 90; a += 2) { const up = spin(spin(n, [['x', -90]]), [['z', a]])[1]; if (up > best[0]) best = [up, a]; } return best[1] * s; };
  const put = (side, s) => { const turn = [['x', -90], ['z', roll(s)], ['y', s * 24]], p = spin([m[0] * s, m[1], m[2]], turn); return place(h, { side, turn, at: sub([s * 5, 0, 1.5], p) }); };
  return { hands: [put('R', 1), put('L', -1)], things: [box([0, 0, -1.2], [6, .1, 3.9], [], .05)], cam };
}
