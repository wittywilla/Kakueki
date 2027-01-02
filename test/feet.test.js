// A shoe always covers the end of the leg: in every pose, outfit and direction, and in the moments between two poses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { figure, placed } from '../client/manga-art.js';
const POSES = ['stand', 'walk', 'run', 'crouch', 'sit', 'seiza', 'bow', 'jump', 'floor', 'dogeza', 'kneel', 'ride', 'fly', 'fall', 'lie', 'bed'], PEOPLE = ['haru', 'ken', 'mei', 'boss', 'clerk', 'attendant', 'gran', 'jii', 'kumada', 'mimi', 'kid', 'sora', 'daichi', 'priya', 'yone', 'kitsu', 'mame'];
const LEG = /<path d="M(\S+) (\S+)L(\S+) (\S+)L(\S+) (\S+)" fill="none" stroke="[^"]+" stroke-width="([\d.]+)"/, CUP = /<path transform="translate\((\S+) (\S+)\) rotate\((\S+)\)" d="M-([\d.]+)-2V0A/g;

test('the shoe covers the end of the leg in every pose and in between', () => {
  const bad = []; let seen = 0;
  const check = (name, q, what) => {
    const svg = figure(placed({ cam: 'wide', who: [[name, 100, 'happy', q]] })[0]), cups = [...svg.matchAll(CUP)].filter((m, i, all) => i % 2 === 0), at = cups.map(m => m.index);
    if (cups.length !== 2) return bad.push(`${what}: ${cups.length} shoes`);
    cups.forEach((m, i) => {
      const before = svg.slice(i ? at[0] : 0, at[i]), legs = [...before.matchAll(new RegExp(LEG, 'g'))].map(v => v.slice(1).map(Number)), wide = Math.max(...legs.slice(-3).map(v => v[6])), leg = legs.filter(v => v[6] === wide).pop(), [hx, hy, kx, ky, x, y, w] = leg, [cx, cy, a, R] = m.slice(1).map(Number), turn = a * Math.PI / 180; seen++;
      // Every point round the half of the leg's end that points away from the knee has to lie inside the cup.
      const near = Math.abs(Math.atan2(y - ky, x - kx) - turn - Math.PI / 2), short = Math.hypot(x - kx, y - ky) < 7 + w, shin = short && Math.cos(near) < .99 ? Math.atan2(y - hy, x - hx) : Math.atan2(y - ky, x - kx);
      for (let d = -90; d <= 90; d += 15) { const t = shin + d * Math.PI / 180, px = x + Math.cos(t) * w / 2 - cx, py = y + Math.sin(t) * w / 2 - cy, v = -px * Math.sin(turn) + py * Math.cos(turn); if (Math.hypot(px, py) > R + .15 || v < -2) return bad.push(`${what}: leg ${i} shows ${Math.hypot(px, py).toFixed(1)} past ${R}`); }
    });
  };
  for (const name of PEOPLE) for (const face of [1, -1]) for (const feet of [undefined, 'slippers']) {
    for (const pose of POSES) { check(name, { pose, face, feet }, `${name} ${pose} ${face} ${feet || ''}`); if (pose === 'walk' || pose === 'run') for (let s = 0; s < 8; s++) check(name, { pose, face, feet, step: s / 8 }, `${name} ${pose} step ${s} ${face}`); }
    if (!feet) for (const from of POSES) for (const pose of POSES) if (from !== pose) for (const t of [.25, .5, .75]) check(name, { pose, face, mix: { from: { pose: from, face }, t } }, `${name} ${from} to ${pose} at ${t}`);
  }
  assert.ok(seen > 9000, `${seen} legs looked at`); assert.deepStrictEqual(bad.slice(0, 20), [], `${bad.length} bare legs`);
});
test('no ink is left inside the join of Maimai\'s neck and eyestalks', () => {
  for (const mood of ['happy', 'sad', 'shock', 'angry', 'sleepy', 'puzzled', 'dizzy', 'proud']) for (const face of [1, -1]) {
    const svg = figure(placed({ cam: 'wide', who: [['maimai', 100, mood, { face }]] })[0]), from = svg.indexOf('M9 44q'), to = svg.indexOf('<ellipse', from), join = svg.slice(svg.lastIndexOf('<path', from), to), lines = join.match(/<path [^>]+>/g);
    const ink = lines.map(l => /stroke="#(?!FFF)/i.test(l) && !/stroke-width="0"/.test(l)), widest = ink.lastIndexOf(true), first = ink.indexOf(false);
    assert.ok(from > 0 && lines.length === 6, `${mood}: ${lines.length} parts`); assert.ok(widest < first, `${mood}: ink is drawn over the color`);
  }
});
test('what somebody carries stays put while they walk or run, and the other arm swings', () => {
  const at = (name, q) => { const s = figure(placed({ cam: 'wide', who: [[name, 100, 'plain', q]] })[0]), m = s.match(/<g data-big="." transform="translate\((\S+) (\S+)\)/); return m && [+m[1], +m[2], s]; };
  for (const pose of ['walk', 'run']) for (const face of [1, -1]) for (const hand of ['l', 'r', 'both']) for (const thing of ['stampbook', 'bag', 'umbrella', 'phone', 'letter', 'papercup', 'suitcase', 'box', 'sketchbook']) {
    const all = Array.from({ length: 8 }, (_, i) => at('haru', { pose, face, step: i / 8, hold: [thing, hand] })), span = k => Math.max(...all.map(v => v[k])) - Math.min(...all.map(v => v[k])), what = `${thing} in ${hand}, ${pose} ${face}`;
    assert.ok(all.every(Boolean), what); assert.ok(span(0) < 7 && span(1) < 5, `${what} moves ${span(0).toFixed(1)} by ${span(1).toFixed(1)}`); assert.ok(all.every(v => v[1] > -90), `${what} is up at the face`); assert.ok(new Set(all.map(v => v[2])).size >= 4, `${what}: nothing moves`);
  }
});
test('Mike runs on all fours, with the book in the mouth', () => { const f = step => figure(placed({ cam: 'wide', who: [['mike', 100, 'happy', { pose: 'run', step, hold: ['stampbook', 'both', 55, 90] }]] })[0]); assert.notEqual(f(0), f(.5)); assert.ok(f(0).length > 2000); });
