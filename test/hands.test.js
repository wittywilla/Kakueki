// The close-up hands. They all come from one jointed model, so these check the model, each pose, and that the drawings in the app are the ones the model makes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bend, place, clash, cross, dot, sub, unit, spin, LIMITS, FINGERS, BONES } from '../scripts/hands/model.js';
import { pose, POSE_NAMES, SHOTS } from '../scripts/hands/poses.js';
import { draw, look } from '../scripts/hands/draw.js';
import { readFileSync } from 'node:fs';
import { SHAPES } from '../client/hand-shapes.js';
globalThis.document ??= { documentElement: { dataset: {} }, createElement: () => ({}), addEventListener() {}, getElementById: () => null }; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.Audio ??= class { addEventListener() {} }; globalThis.location ??= { hash: '' };
const { hand, HANDS, RIM, secondTone, tell } = await import('../client/hands.js');

const scenes = Object.fromEntries(Object.keys(SHOTS).map(k => [k, SHOTS[k]()])), each = f => { for (const k in scenes) scenes[k].forEach((s, i) => s.hands.forEach((q, n) => f(q, `${k}, step ${i + 1}, hand ${n + 1}`, s))); };
// Which hand it is, from the bones alone: with the palm towards you and the fingers up, a right thumb is on your right.
const sideOf = q => (dot(cross(q.x, q.y), q.z) > 0 ? 'R' : 'L');

test('every hand has four fingers and a thumb, of natural lengths', () => each((q, where) => {
  assert.deepEqual(Object.keys(q.joints).filter(k => Array.isArray(q.joints[k][0])).sort(), ['index', 'middle', 'pinky', 'ring', 'thumb'], where);
  const long = f => q.joints[f].slice(1).reduce((s, p, i) => s + Math.hypot(...sub(p, q.joints[f][i])), 0), [i, m, r, p] = FINGERS.map(long);
  assert.ok(m > i && m > r && r > p && i > p, where + ': middle longest, little finger shortest'); for (const f in BONES) assert.ok(Math.abs(long(f) - BONES[f].bones.reduce((a, b) => a + b)) < 1e-6, where);
}));
test('every thumb is on the correct side, and the fingers are in order', () => each((q, where) => {
  assert.equal(sideOf(q), q.side, where); const along = p => dot(sub(p, q.joints.wrist), q.x), at = FINGERS.map(f => along(q.joints[f][0]));
  assert.ok(at[0] > at[1] && at[1] > at[2] && at[2] > at[3], where + ': index, middle, ring, little'); assert.ok(along(q.joints.thumb[0]) > at[1], where + ': the thumb starts beside the index finger');
}));
test('no joint bends further than a real one', () => { for (const k of POSE_NAMES) { const q = pose(k); for (const f of FINGERS) ['mcp', 'pip', 'dip', 'splay'].forEach((n, i) => assert.ok(q[f][i] >= LIMITS[n][0] && q[f][i] <= LIMITS[n][1], `${k} ${f} ${n} ${q[f][i]}`)); ['out', 'up', 'face', 'tmcp', 'tip'].forEach((n, i) => assert.ok(q.thumb[i] >= LIMITS[n][0] && q.thumb[i] <= LIMITS[n][1], `${k} thumb ${n} ${q.thumb[i]}`)); }
  each((q, where) => { const [a, b] = q.pose.wrist || [0, 0]; assert.ok(a >= LIMITS.flex[0] && a <= LIMITS.flex[1] && b >= LIMITS.dev[0] && b <= LIMITS.dev[1], where); }); });
test('fingers touch without sinking into each other', () => { for (const k of POSE_NAMES) { const [deep, what] = clash(bend(pose(k))); assert.ok(deep < .4, `${k}: ${what} by ${deep.toFixed(2)} cm`); } });
test('every wrist joins its arm, and a sleeve covers the end of it', () => each((q, where) => {
  const arm = q.parts.find(x => x.part === 'arm'), sleeve = q.parts.find(x => x.part === 'sleeve'); assert.ok(arm && sleeve, where); const gap = Math.hypot(...sub(arm.a, q.joints.wrist)); assert.ok(gap < 1, where + ': the arm starts at the wrist');
  const [n, end] = arm.cut[0], [, from] = sleeve.cut[0], [, to] = sleeve.cut[1]; assert.ok(end > from + .5 && end < to - .5, where + ': the arm ends inside the sleeve'); assert.ok(sleeve.ra > arm.rb, where + ': and the sleeve is wider'); assert.ok(dot(n, n) > .99);
}));
test('a left hand is a right hand in a mirror', () => { for (const k of ['flat', 'ring', 'peace', 'in3']) { const b = bend(pose(k)), r = place(b), l = place(b, { side: 'L' }); for (const f in BONES) r.joints[f].forEach((p, i) => assert.ok(Math.hypot(p[0] + l.joints[f][i][0], p[1] - l.joints[f][i][1], p[2] - l.joints[f][i][2]) < 1e-9, k + f)); assert.equal(sideOf(r), 'R'); assert.equal(sideOf(l), 'L'); } });
// Straight fingers, counted from the joints: what a learner would count.
const up = q => Object.keys(BONES).filter(f => { const [a, b] = [unit(sub(q.joints[f][1], q.joints[f][0])), unit(sub(q.joints[f][3], q.joints[f][2]))]; return dot(a, b) > .8 && (f === 'thumb' ? q.pose.thumb[3] < 15 && q.pose.thumb[0] > 30 : q.pose[f][0] < 30); });
test('counting hands show the right fingers', () => {
  const want = { in1: FINGERS, in2: ['middle', 'ring', 'pinky'], in3: ['ring', 'pinky'], in4: ['pinky'], in5: [], point: ['index'], two: ['index', 'middle'], three: ['index', 'middle', 'ring'], four: FINGERS, peace: ['index', 'middle'], spread: [...FINGERS, 'thumb'], fist: [], pinky: ['pinky'], ring: ['middle', 'ring', 'pinky'] };
  for (const k in want) assert.deepEqual(up(bend(pose(k))).sort(), [...want[k]].sort(), k);
});
test('the OK ring closes, and the promise fingers really cross', () => {
  const r = bend(pose('ring')), gap = Math.hypot(...sub(r.joints.thumb[3], r.joints.index[3])) - BONES.thumb.r[3] - BONES.index.r[3]; assert.ok(Math.abs(gap) < .2, 'thumb and index fingertip touch: ' + gap); const way = unit(sub(r.joints.index[3], r.joints.thumb[3])), pads = [dot(way, r.frames.thumb[2].pad), -dot(way, r.frames.index[2].pad)]; assert.ok(Math.min(...pads) > .25, 'they meet on the pad side of both, never the nail side: ' + pads);
  const [a, b] = scenes['promise front'][0].hands; assert.equal(a.side + b.side, 'RR', 'two right hands, one from each person'); const A = a.joints.pinky, B = b.joints.pinky;
  assert.ok(A[0][0] < B[0][0] && A[1][0] > B[1][0], 'the fingers cross'); assert.ok(A[0][2] > B[0][2] && A[2][2] < B[1][2] + .2 && B[2][2] > A[1][2] - .2, 'and each bends over the other');
});
test('praying hands are a left and a right, palms together', () => { const [r, l] = scenes['pray front'][0].hands; assert.equal(r.side + l.side, 'RL'); assert.ok(dot(r.z, l.z) < -.99); assert.ok(r.joints.middle[3][0] < 0 && l.joints.middle[3][0] > 0); });
test('a card is held between thumb and finger of both hands', () => { const s = scenes['give own'][0], c = s.things[0]; for (const q of s.hands) for (const p of [q.pads.thumb, q.pads.index]) { const d = sub(p, c.c); assert.ok(Math.abs(dot(d, c.axes[1])) < .55 && Math.abs(dot(d, c.axes[0])) < c.half[0] + .1 && Math.abs(dot(d, c.axes[2])) < c.half[2] + .1, 'touching the card'); } assert.ok(s.hands.every(q => q.pads.thumb[1] > q.pads.index[1]), 'thumbs on top'); });
// How many separate fingertips can be seen, counted in the finished picture.
test('the fingertips that should show do show', () => {
  const seen = (k, cam) => { const s = scenes[k][0], v = look(s), tips = new Set(v.W.filter(Boolean).filter(q => /3$|thumb2/.test(q.part)).map(q => q.hand + q.part)); return tips.size; };
  for (const [k, n] of [['spread front', 5], ['spread back', 5], ['flat front', 5], ['peace back', 2], ['in1 front', 4], ['show4 front', 5]]) assert.equal(seen(k), n, k);
});
test('the app has every drawing, and they match the model', () => {
  assert.deepEqual(Object.keys(SHAPES), Object.keys(SHOTS)); for (const k in SHOTS) assert.equal(SHAPES[k].steps.length, scenes[k].length, k);
  for (const k of ['peace front', 'in3 own']) { const { box, ...a } = draw(scenes[k][0]).art; assert.deepEqual(SHAPES[k].steps[0], a, k + ' is out of date: run node scripts/hands/build.mjs'); }
});
// The ring is the sign people ask about first, so the hole has to look round from where you see it. A full circle would be 1. The thumb and fingertip meet at a slight point, so a real one is about a half. The sharp triangle this replaced was a quarter.
test('the OK and money rings are open and round', () => {
  for (const k of ['ring front', 'ring own', 'money front']) {
    const { W, w, h } = look(scenes[k][0]), out = new Uint8Array(W.length), go = []; for (let i = 0; i < w; i++) go.push(i, (h - 1) * w + i); for (let j = 0; j < h; j++) go.push(j * w, j * w + w - 1);
    while (go.length) { const q = go.pop(); if (out[q] || W[q]) continue; out[q] = 1; const i = q % w; if (i) go.push(q - 1); if (i < w - 1) go.push(q + 1); if (q >= w) go.push(q - w); if (q < W.length - w) go.push(q + w); }
    let hole = []; W.forEach((q, n) => { if (q || out[n]) return; const l = [], at = [n]; while (at.length) { const m = at.pop(); if (out[m] || W[m]) continue; out[m] = 1; l.push([m % w, Math.floor(m / w)]); at.push(m - 1, m + 1, m - w, m + w); } if (l.length > hole.length) hole = l; }); const c = [0, 1].map(a => hole.reduce((s, p) => s + p[a], 0) / hole.length), reach = Math.max(...hole.map(p => Math.hypot(p[0] - c[0], p[1] - c[1])));
    const hand = W.filter(Boolean).length; assert.ok(hole.length / hand > .08, `${k}: the hole is big enough to see (${(hole.length / hand).toFixed(3)})`); assert.ok(hole.length / (Math.PI * reach * reach) > .45, `${k}: and round (${(hole.length / (Math.PI * reach * reach)).toFixed(2)})`);
  }
});
test('one person has one skin tone, and only a pinky promise has two people', () => {
  for (const k of HANDS) for (let t = 0; t < 5; t++) assert.equal(secondTone(k, t) === t, k !== 'promise front', k);
});
test('the words for the back of a counting hand are not the words for its palm', () => { for (let n = 1; n <= 5; n++) for (const ja of [false, true]) assert.notEqual(tell(`in${n} front`, ja), tell(`in${n} own`, ja)); });
test('every hand has a light edge that shows up on dark backgrounds', () => {
  const lum = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(x => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }, than = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
  const css = readFileSync(new URL('../client/style.css', import.meta.url), 'utf8'), dark = [...new Set(css.match(/--(?:bg|fill|panel): ?#[0-9a-f]{6}/gi).map(s => s.slice(-7)))].filter(c => lum(c) < .2); assert.ok(dark.length); for (const c of [...dark, '#4A353B']) assert.ok(than(RIM, c) > 7, c + ' ' + than(RIM, c));
  for (const k of HANDS) assert.ok(hand(k).includes(`stroke="${RIM}"`), k);
});
