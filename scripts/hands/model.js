// One hand, built from a palm, a thumb, four fingers and a wrist. Every hand in the app is this one, bent at its joints, so none can gain a finger or swap a thumb.
// Sizes are centimetres. The hand described here is a RIGHT hand with its palm facing you and its fingers up: x runs towards the thumb, y along the fingers, z out of the palm.
// A left hand is the same hand mirrored, which is how real hands are.
const R = Math.PI / 180;
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => add(a, sub(b, a), t), turn = (u, v, deg) => add([u[0] * Math.cos(deg * R), u[1] * Math.cos(deg * R), u[2] * Math.cos(deg * R)], v, Math.sin(deg * R));
export function spin(p, moves = []) { for (const [axis, deg] of moves) { const c = Math.cos(deg * R), s = Math.sin(deg * R), [x, y, z] = p; p = axis === 'x' ? [x, y * c - z * s, y * s + z * c] : axis === 'y' ? [x * c + z * s, y, -x * s + z * c] : [x * c - y * s, x * s + y * c, z]; } return p; }

export const FINGERS = ['index', 'middle', 'ring', 'pinky'];
// Where each finger leaves the palm, how long its three bones are, and how thick it is at each joint.
export const BONES = {
  index: { at: [3, 8.5, 0], bones: [4.3, 2.5, 1.7], r: [1.02, .99, .93, .82] },
  middle: { at: [.97, 8.85, -.15], bones: [4.75, 2.85, 1.8], r: [1.04, 1.01, .95, .84] },
  ring: { at: [-1.07, 8.5, -.1], bones: [4.4, 2.7, 1.8], r: [1.01, .98, .92, .81] },
  pinky: { at: [-2.98, 7.6, .1], bones: [3.5, 2, 1.6], r: [.93, .88, .83, .73] },
  thumb: { at: [1.9, 1.5, .55], bones: [4.1, 3.1, 2.2], r: [1.45, 1.18, 1.12, .96] },
};
// A joint can only bend this far: [least, most], in degrees. Hands that break these look broken, so a test checks every pose.
export const LIMITS = { mcp: [-25, 95], pip: [-3, 112], dip: [-6, 85], splay: [-26, 22], out: [-5, 70], up: [-10, 75], face: [-50, 100], tmcp: [-12, 65], tip: [-25, 85], flex: [-75, 80], dev: [-25, 35] };

// A pose: index, middle, ring and pinky are [knuckle, middle joint, end joint, sideways (towards the thumb is positive)].
// thumb is [away from the fingers, out of the palm, which way the pad faces (0 towards the fingers, 90 into the palm), middle joint, end joint]. wrist is [bend towards the palm, bend towards the thumb].
export function bend(pose, { arm = 7, sleeve = 3.6 } = {}) {
  const parts = [], joints = {}, pads = {}, frames = {}, cone = (a, b, ra, rb, part, k = 0) => parts.push({ a, b, ra, rb, part, k });
  // Palm.
  const base = { index: [1.35, .9, -.1], middle: [.45, .8, -.2], ring: [-.45, .8, -.2], pinky: [-1.3, .9, -.05] };
  for (const f of FINGERS) cone(base[f], add(BONES[f].at, [0, -.35, 0]), 1.35, f === 'pinky' ? 1.05 : 1.18, 'palm', 1);
  cone([-2.15, 1.9, .45], [-2.95, 5.6, .3], 1.3, 1.1, 'palm', 1.1); // the soft edge under the little finger
  FINGERS.forEach((f, i) => {
    const B = BONES[f], [m, p, d, s] = pose[f], c = [-3, 0, 3, 6][i], u = [Math.sin(s * R), Math.cos(s * R), 0], v = unit([Math.sin(c * R) * Math.cos(s * R), -Math.sin(c * R) * Math.sin(s * R), Math.cos(c * R)]);
    let at = B.at, a = 0; joints[f] = [at]; frames[f] = [];
    [m, p, d].forEach((x, k) => { a += x; const dir = turn(u, v, a), pad = turn(v, u, -a), to = add(at, dir, B.bones[k]); cone(at, to, B.r[k], B.r[k + 1], f + (k + 1), 0); joints[f].push(to); frames[f].push({ dir, pad, side: cross(dir, pad) }); at = to; });
    pads[f] = add(at, frames[f][2].pad, B.r[3]);
  });
  // The skin between neighbouring fingers. It goes where the fingers go, and isn't there when one is bent and the other isn't.
  for (let i = 0; i < 3; i++) { const a = FINGERS[i], b = FINGERS[i + 1]; if (Math.abs(pose[a][0] - pose[b][0]) < 35) { const mid = mix(add(joints[a][0], frames[a][0].dir, 1.05), add(joints[b][0], frames[b][0].dir, 1.05), .5); cone(mix(joints[a][0], joints[b][0], .5), mid, .8, .55, 'palm', .7); } }
  // Thumb.
  { const B = BONES.thumb, [out, up, face, m, d] = pose.thumb, dir0 = [Math.sin(out * R) * Math.cos(up * R), Math.cos(out * R) * Math.cos(up * R), Math.sin(up * R)];
    const u = unit(add([-1, 0, 0], dir0, dir0[0])), w = cross(dir0, u), pad0 = turn(u, w[2] > 0 ? [-w[0], -w[1], -w[2]] : w, face); let at = B.at, a = 0; joints.thumb = [at]; frames.thumb = [];
    [0, m, d].forEach((x, k) => { a += x; const dir = turn(dir0, pad0, a), pad = turn(pad0, dir0, -a), to = add(at, dir, B.bones[k]); cone(at, to, B.r[k], B.r[k + 1], k ? 'thumb' + k : 'palm', k ? 0 : 1.2); joints.thumb.push(to); frames.thumb.push({ dir, pad, side: cross(dir, pad) }); at = to; });
    pads.thumb = add(at, frames.thumb[2].pad, B.r[3]);
    cone(mix([2.2, 3.4, .1], joints.thumb[0], .2), mix(joints.thumb[1], joints.index[0], .33), .95, .6, 'palm', 1.3); } // the web between thumb and index finger
  // Wrist, arm and sleeve.
  const [flex, dev] = pose.wrist || [0, 0], down = spin([0, -1, 0], [['x', -flex], ['z', -dev]]), wide = spin([1, 0, 0], [['z', -dev]]), at = (k, x) => add(add([0, .2, 0], down, k), wide, x);
  // An arm is wider than it's deep, so it's a cone squeezed from front to back.
  const wider = (o, f) => ({ ...o, wide, f }), stop = [down, dot(down, at(sleeve ? arm - sleeve + .9 : arm, 0)), 1]; // inside a sleeve the arm stops early, so the sleeve always covers its end
  parts.push(wider({ a: at(-.6, 0), b: at(arm + 2, 0), ra: 1.62, rb: 2.15, part: 'arm', k: 1.5, cut: [stop] }, 1.5)); joints.wrist = at(0, 0); joints.elbow = at(arm, 0);
  if (sleeve) { const from = [down, dot(down, at(arm - sleeve, 0)), -1]; parts.push(wider({ a: at(arm - sleeve - 2, 0), b: at(arm + 2, 0), ra: 2.35, rb: 2.75, part: 'sleeve', k: 0, cut: [from, [down, dot(down, at(arm + .15, 0)), 1]] }, 1.4)); }
  return { parts, joints, pads, frames, pose };
}

// Puts a hand somewhere: mirrored for a left hand, then turned, then moved.
// hold: 'arm' keeps the arm straight and lets the hand bend at the wrist, as when waving.
export function place(hand, { side = 'R', turn: moves = [], at = [0, 0, 0], hold } = {}) {
  const [flex, dev] = hand.pose.wrist || [0, 0], first = hold === 'arm' ? [['z', dev], ['x', flex]] : [], flip = side === 'L' ? -1 : 1, D = v => { v = spin(v, first); return spin([v[0] * flip, v[1], v[2]], moves); }, P = v => add(D(v), at);
  return {
    side, pose: hand.pose, parts: hand.parts.map(x => ({ ...x, a: P(x.a), b: P(x.b), wide: x.wide && D(x.wide), cut: x.cut?.map(([n, d, s]) => { const m = D(n); return [m, d + dot(m, at), s]; }) })),
    joints: Object.fromEntries(Object.entries(hand.joints).map(([k, v]) => [k, Array.isArray(v[0]) ? v.map(P) : P(v)])), pads: Object.fromEntries(Object.entries(hand.pads).map(([k, v]) => [k, P(v)])),
    frames: Object.fromEntries(Object.entries(hand.frames).map(([k, v]) => [k, v.map(f => ({ dir: D(f.dir), pad: D(f.pad), side: D(f.side) }))])), x: D([1, 0, 0]), y: D([0, 1, 0]), z: D([0, 0, 1]), P,
  };
}

// How far a point is from a bone with its flesh on (a cone with round ends).
const ready = new WeakMap();
const prepare = o => { const { a, b, ra, rb } = o, x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l2 = x * x + y * y + z * z, rr = ra - rb, q = { x, y, z, l2, rr, a2: l2 - rr * rr, il2: 1 / l2, srr: Math.sign(rr) * rr * rr }; ready.set(o, q); return q; };
export function coneAt(p, o) {
  const q = ready.get(o) || prepare(o), { a, ra, rb, wide } = o, { x, y, z, l2, rr, a2, il2, srr } = q; let px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
  if (wide) { const off = (px * wide[0] + py * wide[1] + pz * wide[2]) * (1 - 1 / o.f); px -= wide[0] * off; py -= wide[1] * off; pz -= wide[2] * off; }
  const t = px * x + py * y + pz * z, u = t - l2, qx = px * l2 - x * t, qy = py * l2 - y * t, qz = pz * l2 - z * t, x2 = qx * qx + qy * qy + qz * qz, y2 = t * t * l2, z2 = u * u * l2, k = srr * x2;
  if (Math.sign(u) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
  if (Math.sign(t) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
  return (Math.sqrt(x2 * a2 * il2) + t * rr) * il2 - ra;
}
// How deep two parts of one hand sink into each other, leaving out parts that are joined. Real fingers press and flatten a little, so up to about a quarter of a centimetre is fine.
export function clash(hand) {
  const fam = s => s.replace(/\d/, ''), all = hand.parts.filter(x => !['arm', 'sleeve'].includes(x.part)); let worst = [0, ''];
  for (const x of all) if (x.part !== 'palm') for (const y of all) {
    if (x === y || (fam(x.part) === fam(y.part) && Math.abs(x.part.slice(-1) - y.part.slice(-1)) < 2) || (y.part === 'palm' && /1$/.test(x.part))) continue;
    for (let t = .15; t <= 1; t += .17) { const d = coneAt(mix(x.a, x.b, t), y) - (x.ra + (x.rb - x.ra) * t); if (-d > worst[0]) worst = [-d, x.part + '/' + y.part]; }
  }
  return worst;
}
// Finds joint angles that make something true, such as two fingertips touching. goal(hand) is 0 when it's right.
export function solve(pose, free, goal, rounds = 400) {
  let best = structuredClone(pose), score = Infinity; const lim = { thumb: ['out', 'up', 'face', 'tmcp', 'tip'], finger: ['mcp', 'pip', 'dip', 'splay'] };
  const cost = q => { const h = bend(q); let c = goal(h); const [depth] = clash(h); c += Math.max(0, depth - .12) ** 2 * 30; for (const f of free) q[f].forEach((v, i) => (c += ((v - pose[f][i]) / 60) ** 2 * .05)); return c; };
  score = cost(best); let step = 24;
  for (let n = 0; n < rounds && step > .2; n++) { let moved = false; for (const f of free) for (let i = 0; i < best[f].length; i++) for (const s of [-1, 1]) { const q = structuredClone(best), [lo, hi] = LIMITS[lim[f === 'thumb' ? 'thumb' : 'finger'][i]]; q[f][i] = Math.min(hi, Math.max(lo, q[f][i] + s * step)); const c = cost(q); if (c < score - 1e-6) { best = q; score = c; moved = true; } } if (!moved) step *= .6; }
  for (const f of free) best[f] = best[f].map(v => Math.round(v * 10) / 10); best.score = score; return best;
}
