import test from 'node:test';
import assert from 'node:assert/strict';
import { pathPoints, resample, judge, mark, advance, explain, extraGoes, PLACE } from '../client/strokes.js';
// Simple strokes drawn for this test.
const D = { ten: ['M15,50C40,50,70,50,95,50', 'M55,12c0,30,0,60,0,85'], three: ['M25,25c20,0,40,0,60,0', 'M30,52c17,0,33,0,50,0', 'M12,85c30,0,60,0,86,0'], i: ['M20,30c0,20,0,40,14,50', 'M75,35c8,8,14,20,16,32'], dots: ['M30,30c4,3,8,6,11,11', 'M60,28c4,3,8,6,11,11'] };
const model = k => D[k].map(d => resample(pathPoints(d))), wobble = (s, dx = 0, dy = 0, k = 1) => s.map(([x, y], i) => [x * k + dx + Math.sin(i * 1.7) * 1.2, y * k + dy + Math.cos(i * 2.3) * 1.2]);
const rev = s => [...s].reverse();
test('paths: relative, absolute and smooth curves', () => {
  assert.deepEqual(pathPoints('M10,10c0,10,10,20,20,20').at(-1), [30, 30]);
  assert.deepEqual(pathPoints('M10,10C10,20,20,30,30,30s10-5,20-20').at(-1), [50, 10]);
  assert.deepEqual(pathPoints('M1.5.5c0,0,0,0-1-.25').at(-1), [.5, .25]); assert.throws(() => pathPoints('M0,0L5,5'));
});
test('good writing passes, even a little small, large or off centre', () => {
  for (const k of Object.keys(D)) for (const [dx, dy, z] of [[0, 0, 1], [6, -5, 1], [9, 8, .85], [-4, -4, 1.1]]) assert.deepEqual(mark(model(k).map(s => wobble(s, dx, dy, z)), model(k)), { ok: true, faults: [] }, `${k} ${dx} ${dy} ${z}`);
});
test('wrong order is named', () => {
  const [a, b, c] = model('three'), r = mark([a, c, b], [a, b, c]); assert.deepEqual(r.faults.map(f => [f.why, f.at, f.drew]), [['order', 1, 2], ['order', 2, 1]]);
  assert.equal(explain(r.faults[0]), 'Stroke 2 should have come next, but you drew stroke 3.');
  assert.equal(mark([...model('ten')].reverse(), model('ten')).faults[0].why, 'order'); assert.equal(mark([...model('dots')].reverse(), model('dots')).faults[0].why, 'order');
});
test('wrong direction is named, including short dots', () => {
  for (const k of Object.keys(D)) model(k).forEach((_, n) => { const r = mark(model(k).map((s, i) => wobble(i === n ? rev(s) : s)), model(k)); assert.deepEqual(r.faults.map(f => [f.why, f.at]), [['direction', n]], `${k} stroke ${n + 1}`); });
});
test('place, shape, length and number of strokes', () => {
  const [a, b] = model('ten'); assert.equal(judge(b.map(([x, y]) => [x + 25, y]), [a, b], 1).why, 'position');
  assert.equal(judge(resample([[15, 50], [35, 50]]), [a, b], 0).why, 'short'); assert.equal(judge(resample([[15, 80], [55, 20], [95, 80]]), [a, b], 0).why, 'shape');
  const m = mark(model('three').slice(0, 2), model('three')).faults[0]; assert.equal(m.why, 'count'); assert.deepEqual(m.missing.length >= 1, true); assert.equal(mark([a, b, b], [a, b]).faults[0].need, 2);
});
test('guidance fades with clean goes and returns after slips', () => {
  let w; for (const want of [1, 2, 3]) { w = advance(w, 0); assert.equal(w.stage, want); }
  w = advance(w, 0); assert.deepEqual([w.stage, w.clean, w.tries], [3, 1, 4]); w = advance(w, 1); assert.deepEqual([w.stage, w.clean], [2, 0]);
  assert.equal(advance({ stage: 1 }, 1).stage, 1); assert.equal(advance({ stage: 1 }, 3).stage, 0); assert.equal(advance({ stage: 0 }, 9).stage, 0);
});
test('KanjiVG files are read in stroke order', async () => {
  const { strokesFrom } = await import('../scripts/import.js');
  assert.deepEqual(strokesFrom('<g id="kvg:StrokePaths_1"><path id="kvg:1-s2" kvg:type="x" d="M2,2c0,0,1,1,2,2"/><path id="kvg:1-s1" d="M1,1c0,0,1,1,2,2"/></g>'), ['M1,1c0,0,1,1,2,2', 'M2,2c0,0,1,1,2,2']);
});
test('picking strokes always offers one right answer and says where each one goes', async () => {
  const { describe, choicesFor } = await import('../client/strokes.js');
  for (const k of Object.keys(D)) { const m = model(k); m.forEach((p, i) => { const c = choicesFor(m, i); assert.ok(c.length >= 2 && c.length <= 3); assert.equal(c.filter(o => o.stroke === i && !o.back).length, 1); assert.match(describe(p), /heading (down|up|left|right)/); }); }
});
test('two swapped strokes are explained once', async () => {
  const { explainAll } = await import('../client/strokes.js'), [a, b, c] = model('three');
  assert.equal(explainAll(mark([a, c, b], [a, b, c]).faults), 'You swapped strokes 2 and 3.');
});
test('a stroke has to start, run and end where it belongs', () => {
  const m = model('ten'), [a, b] = m, move = (s, dx, dy) => s.map(([x, y]) => [x + dx, y + dy]), turn = (s, dx, dy) => s.map(([x, y], i) => [x + dx * i / 23, y + dy * i / 23]);
  for (const place of Object.values(PLACE)) { assert.ok(judge(wobble(b, 4, 4), m, 1, { place }).ok); assert.deepEqual(judge(move(b, -12, 0), m, 1, { place }), { ok: false, why: 'position', where: 'far left' }); assert.equal(judge(move(a, 0, 12), m, 0, { place }).where, 'low'); }
  assert.equal(judge(turn(a, 0, 16), m, 0).why, 'end'); assert.equal(judge(turn([...a].reverse(), 0, -15).reverse(), m, 0).why, 'start');
  assert.equal(explain({ why: 'start', at: 1, where: 'high' }), 'Stroke 2 starts too high.');
});
test('strokes that should cross have to cross', () => {
  const m = [[[20, 40], [90, 40]], [[55, 25], [55, 90]]].map(s => resample(s)), r = mark([m[0], resample([[55, 42], [55, 92]])], m); assert.deepEqual(r.faults.map(f => f.why), ['cross']); assert.equal(explain(r.faults[0]), 'Stroke 2 should cross stroke 1.');
});
test('every real character passes when it is written well, and not when a stroke has moved', async () => {
  const { readFileSync } = await import('node:fs'), { strokes } = JSON.parse(readFileSync(new URL('../third_party/kanjivg/strokes.json', import.meta.url))); let caught = 0, all = 0; const bad = [];
  for (const [ch, ds] of Object.entries(strokes)) { const m = ds.map(d => resample(pathPoints(d))); if (!mark(m.map(s => wobble(s, 3, -2, .97)), m).ok) bad.push(ch); m.forEach((_, i) => { if (m.length < 3) return; all++; if (!mark(m.map((s, j) => (j === i ? s.map(([x, y]) => [x + 13, y + 9]) : s)), m).ok) caught++; }); }
  assert.deepEqual(bad, []); assert.ok(caught / all > .9, `${caught} of ${all}`);
});
test('strokes that keep going wrong earn extra goes, which clean goes work off', () => {
  let n = extraGoes(0, 1, 2); assert.equal(n, 2); n = extraGoes(n, 0, 1); assert.equal(n, 2); n = extraGoes(n, 0, 0); assert.equal(n, 1); assert.equal(extraGoes(n, 0, 0), 0); assert.equal(extraGoes(0, 0, 1), 0); assert.equal(extraGoes(1, 9, 9), 4);
});
