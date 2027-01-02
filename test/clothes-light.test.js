// In evening light, white clothes once turned the color of skin, and somebody looked undressed. This measures each light over a top and the skin next to it.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
globalThis.document ??= {};
const { cel } = await import('../client/anime-art.js'), { placed } = await import('../client/manga-art.js'), { COLORS } = await import('../client/anime-people.js');
const LIGHT = [['#FFFFFF', 0], ...[...readFileSync(new URL('../client/anime.js', import.meta.url), 'utf8').match(/const LIGHT = \{(.*?)\};/)[1].matchAll(/'(#\w{6})', ([.\d]+)/g)].map(m => [m[1], +m[2]])];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), under = (c, [t, o]) => rgb(c).map((v, i) => v * (1 - o) + rgb(t)[i] * o);
// How blue or yellow a color is, and how light: OKLab, times 100.
const lab = c => { const [r, g, b] = c.map(v => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)), l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s].map(v => v * 100); };
const apart = (a, b, light) => Math.hypot(...lab(under(a, light)).map((v, i) => v - lab(under(b, light))[i]));
test('white clothes never look like skin, in any light', () => {
  assert.equal(LIGHT.length, 4); const art = cel(placed({ cam: 'wide', who: [['mei', 170, 'plain', {}]] })[0]); assert.ok(art.includes(COLORS.white[0]), 'Mei wears the same white');
  for (const light of LIGHT) assert.ok(apart(COLORS.white[0], '#FFDDC6', light) > 4.5, light[0]);
});
test("Mei's blouse has a collar and buttons", () => { const art = cel(placed({ cam: 'wide', who: [['mei', 170, 'plain', {}]] })[0]); assert.ok(art.includes('M-7-97L-14-91')); for (const y of [-77, -69, -61]) assert.ok(art.includes(`cy="${y}"`), String(y)); });
