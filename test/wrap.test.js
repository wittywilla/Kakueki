// A robe closes with the wearer's left side on top, so we see a y. The other way round is how the dead are dressed, so nobody may ever wear it that way, even when they turn round.
import test from 'node:test'; import assert from 'node:assert/strict'; 
globalThis.document ??= {};
const { cel } = await import('../client/anime-art.js'), { placed, figure } = await import('../client/manga-art.js');
const OVER = 'M9.500-96.500L-9-64H-13.500L4-96.500z', UNDER = 'M-9.500-96.500h5.500L2-86L-1-81.500z';
const WEARS = [['haru', { wear: 'yukata' }], ['mimi', { wear: 'yukata' }], ['kumada', { wear: 'yukata' }], ['genzo', {}], ['tomoe', {}], ['sora', { wear: 'kimono' }]];
// The sign of the mirroring around a shape: the figure's own turn times the one just outside the collar.
const turnOf = (art, d, mirror) => { const i = art.indexOf(d); assert.ok(i > 0, d); return mirror * +art.slice(0, i).match(/.*<g transform="scale\((-?1) 1\)">/s)[1]; };
test("every wrapped collar has the wearer's left side on top, whichever way they face", () => {
  for (const [n, q] of WEARS) for (const face of [-1, 1]) for (const pose of ['stand', 'walk', 'sit', 'bow']) for (const draw of [cel, figure]) { const f = placed({ cam: 'wide', who: [[n, 170, 'plain', { ...q, face, pose }]] })[0], art = draw(f); assert.equal(turnOf(art, OVER, f.mirror), 1, n + face + pose); assert.ok(art.indexOf(UNDER) < art.indexOf(OVER), n); assert.ok(!art.includes('<!--vee-->'), 'the neck shows'); }
  for (const face of [-1, 1]) { const f = placed({ cam: 'wide', who: [['haru', 170, 'plain', { wear: 'gown', face }]] })[0]; assert.equal(turnOf(cel(f), 'M8-96L-5-64', f.mirror), 1); }
});
test('from behind, a robe has no collar to see', () => { for (const [n, q] of WEARS) assert.ok(!cel(placed({ cam: 'wide', who: [[n, 170, 'plain', { ...q, back: 1 }]] })[0]).includes(OVER), n); });
test('"stop" is an open palm with the thumb nearer the face', () => { const art = a => cel(placed({ cam: 'wide', who: [['haru', 170, 'plain', { a }]] })[0]), thumb = /translate\(([-\d.]+) [-\d.]+\) scale\((-?1) 1\) rotate\([-\d.]+\)"><path d="M-4.3-2L/g; const both = [...art('stop stop').matchAll(thumb)]; assert.equal(both.length, 2); for (const m of both) assert.ok(m[1] * m[2] > 0, 'the thumb points in'); assert.ok(!thumb.test(art('down down'))); });
test("a puzzled face isn't an angry one: no brow slopes down to the nose", () => { const art = cel(placed({ cam: 'wide', who: [['kumada', 170, 'puzzled', {}]] })[0]); assert.ok(!art.includes('M-14-10l8 1')); assert.ok(art.includes('M5-9q4.500')); });
