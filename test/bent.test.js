// Words on a curved sign follow the curve.
import test from 'node:test'; import assert from 'node:assert/strict'; import { bent } from '../client/art.js';
const at = s => [...s.matchAll(/translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)">(.)/g)].map(m => [+m[1], +m[2], +m[3], m[4]]);
test('letters sit on the arch and tilt with it', () => {
  const a = at(bent(100, 20, 10, 'どうぶつえん', { drop: 16, half: 80 })); assert.equal(a.map(x => x[3]).join(''), 'どうぶつえん');
  assert.ok(a[0][1] > a[2][1] && a[5][1] > a[3][1], 'the ends are lower'); assert.ok(a[0][2] < 0 && a[5][2] > 0, 'they lean outward');
  assert.ok(Math.abs(a[0][0] + a[5][0] - 200) < .05 && Math.abs(a[0][2] + a[5][2]) < .05, 'both sides match');
});
test('a sagging banner goes the other way', () => { const a = at(bent(0, 0, 10, 'まつり', { drop: -8, half: 50 })); assert.ok(a[0][1] < a[1][1] && a[0][2] > 0); });
