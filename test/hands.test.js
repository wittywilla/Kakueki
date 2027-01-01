// The close-up hands. They all come from one jointed model, so these check the model, each pose, and that the drawings in the app are the ones the model makes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bend, place, clash, cross, dot, sub, unit, spin, LIMITS, FINGERS, BONES } from '../scripts/hands/model.js';
import { pose, POSE_NAMES, SHOTS } from '../scripts/hands/poses.js';
import { draw, look } from '../scripts/hands/draw.js';
import { SHAPES } from '../client/hand-shapes.js';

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
  const r = bend(pose('ring')), gap = Math.hypot(...sub(r.joints.thumb[3], r.joints.index[3])) - BONES.thumb.r[3] - BONES.index.r[3]; assert.ok(Math.abs(gap) < .2, 'thumb and index fingertip touch: ' + gap); assert.ok(dot(r.frames.thumb[2].pad, r.frames.index[2].pad) < -.25, 'pad to pad, not nail to pad');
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
