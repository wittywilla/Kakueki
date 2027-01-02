// Words on a curved sign follow the curve.
import test from 'node:test'; import assert from 'node:assert/strict'; import { bent } from '../client/art.js';
const at = s => [...s.matchAll(/translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)">(.)/g)].map(m => [+m[1], +m[2], +m[3], m[4]]);
test('letters sit on the arch and tilt with it', () => {
  const a = at(bent(100, 20, 10, 'どうぶつえん', { drop: 16, half: 80 })); assert.equal(a.map(x => x[3]).join(''), 'どうぶつえん');
  assert.ok(a[0][1] > a[2][1] && a[5][1] > a[3][1], 'the ends are lower'); assert.ok(a[0][2] < 0 && a[5][2] > 0, 'they lean outward');
  assert.ok(Math.abs(a[0][0] + a[5][0] - 200) < .05 && Math.abs(a[0][2] + a[5][2]) < .05, 'both sides match');
});
test('a sagging banner goes the other way', () => { const a = at(bent(0, 0, 10, 'まつり', { drop: -8, half: 50 })); assert.ok(a[0][1] < a[1][1] && a[0][2] > 0); });
// Things that bow, sag or curl: nothing with two or more letters is set straight across them. Stamps and ruled lines aren't words.
test('words on an open book, a newspaper and a sagging bag follow it', async () => {
  await import('../client/anime-sets-n5.js'); await import('../client/anime-sets-zero.js'); const { SET_PROPS } = await import('../client/anime-sets.js'), { MORE } = await import('../client/daily-pics.js');
  const things = { ...Object.fromEntries(Object.entries(SET_PROPS).filter(([k]) => /^(pawold|pawpage|lastpage|n5page|n5last|x0news$|x0newssnow|mailbag|envelopebag)/.test(k))), miso: MORE.miso() };
  assert.ok(Object.keys(things).length > 10);
  for (const [name, art] of Object.entries(things)) {
    const words = [...art.matchAll(/<text[^>]*>([^<]+)</g)].map(m => m[1]); assert.ok(words.length, name + ' has words');
    assert.deepEqual(words.filter(w => [...w].length > 1), [], `${name} has words set straight on a curve: use bent() from client/art.js`);
  }
});
