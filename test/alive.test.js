// Nobody in town moves in step with anyone else, and everyone can hold still.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.document ??= { createElement: () => ({ style: {}, classList: { add() {}, toggle() {} }, setAttribute() {}, append() {}, addEventListener() {} }), addEventListener() {}, documentElement: { dataset: {}, style: {} } };
const { animal, pace, frame } = await import('../client/art.js');
const css = f => readFileSync(new URL(`../client/${f}`, import.meta.url), 'utf8');
const read = s => [...s.matchAll(/--tb:([\d.]+)s;--tm:([\d.]+)s;--ts:-([\d.]+)s/g)].map(m => m.slice(1).map(Number));
// When someone's eyes are shut, in the same terms as a-blink in mascot.css.
const shut = ([b, , s], t) => { const at = ((t + s) % (b * 2)) / (b * 2) * 100; return [[46, 48], [93, 95], [96, 98]].some(([a, z]) => at > a && at < z); };

test('a full train never blinks all together', () => {
  for (let trip = 0; trip < 40; trip++) {
    const riders = ['rabbit', 'bear', 'penguin', 'shiba', 'tanuki', 'rabbit'].map(k => read(animal(k, 0, 0))[0]);
    let most = 0, busy = 0, ticks = 0;
    for (let t = 0; t < 120; t += .05) { const n = riders.filter(r => shut(r, t)).length; most = Math.max(most, n); busy += n > 2; ticks++; }
    assert.ok(most < riders.length - 1, `${most} of ${riders.length} at once`);
    assert.ok(busy / ticks < .01, 'three or more shut together should be rare');
  }
});
test('neighbours have different paces and starts', () => {
  const list = Array.from({ length: 60 }, () => read(pace())[0]);
  list.slice(1).forEach((p, i) => { assert.notEqual(p[0], list[i][0]); assert.ok(Math.abs(p[2] - list[i][2]) > 5); });
  for (const [b, m] of list) assert.ok(b >= 3.5 && b <= 7.5 && m >= 8 && m <= 15);
});
test('everyone drawn has parts that move, staff included', () => {
  for (const k of ['shiba', 'penguin', 'rabbit', 'bear', 'tanuki', 'redpanda']) { const s = animal(k, 0, 0); for (const c of ['alive', 'a-head', 'a-eyes', 'blink']) assert.ok(s.includes(`class="${c}`), `${k}: ${c}`); assert.equal(s.split('<g').length, s.split('</g>').length, k); }
  for (const staff of ['penda', 'ponkotsu', 'maimai']) { const s = frame('station-platform', { staff, weather: 'sun' }); assert.match(s, /id="npc"><g class="alive is-\w+" style=/); assert.equal(s.split(/<g[\s>]/).length, s.split('</g>').length, staff); }
});
test('only one place animates eyes, and it stops when less motion is asked for', () => {
  for (const f of ['train.css', 'scenes.css']) assert.doesNotMatch(css(f), /\.blink\{/);
  assert.match(css('mascot.css'), /prefers-reduced-motion:reduce\)\{\.r-mark\{animation:none\}[^}]*\.alive,\.alive \*,\.blink[^}]*animation:none!important/);
});
test('each kind has a habit of its own', () => {
  const s = css('mascot.css'), names = ['rabbit', 'bear', 'penguin', 'shiba', 'tanuki', 'redpanda', 'penda', 'ponkotsu', 'maimai'], habits = names.map(k => new RegExp(`\\.is-${k}[^{]*\\{[^}]*(a-(?!look)\\w+)`).exec(s)?.[1]);
  assert.ok(habits.every(Boolean), String(habits)); assert.equal(new Set(habits).size, names.length); for (const h of habits) assert.ok(s.includes(`@keyframes ${h}{`), h);
});
test('only transform and opacity ever move', () => {
  for (const [, body] of css('mascot.css').matchAll(/@keyframes [\w-]+\{((?:[^{}]*\{[^}]*\})+)\}/g)) for (const [, d] of body.matchAll(/\{([^}]*)\}/g)) for (const x of d.split(';').filter(Boolean)) assert.match(x, /^(transform|opacity):/);
});
test('everyone holds still in timed and graded tests', () => { assert.match(css('mascot.css'), /\.testing \.alive,\.testing \.alive \*[^}]*animation:none!important/); });
