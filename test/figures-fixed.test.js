// Drawing faults that reviewers found once, so they stay fixed.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
globalThis.document ??= {};
const { placed, figure, holding } = await import('../client/manga-art.js'), { placeNoise, footstep } = await import('../client/anime-sound.js'), { SET_SOUND, SET_PLACES } = await import('../client/anime-sets.js'), { made } = await import('../client/anime-people.js');
const fig = (name, q) => placed({ cam: 'wide', who: [[name, 100, 'plain', q]] })[0], draw = (name, q) => figure(fig(name, q)), flaps = s => new Set(s.match(/M-?22-21L-?30-20L/g)).size;
test('the hat with ears has one on each side, and only the near one when seen half from the side', () => { for (const n of ['kid', 'jii', 'mimi', 'haru']) { assert.equal(flaps(draw(n, { hat: 'ears' })), 2, n); assert.equal(flaps(draw(n, { hat: 'ears', face: -1 })), 2, n); assert.equal(flaps(draw(n, { hat: 'ears', pose: 'crouch' })), 1, n); } });
test('the half-made hat keeps its one flap on the left of whoever wears it', () => { // on the right of the picture from the front, and on the left from behind. Turned to the left of the picture, the ear we see is that one
  const where = q => { const f = fig('kid', { hat: 'oneear', ...q }), m = [...new Set(figure(f).match(/M-?22-21L-?30-20L/g))]; return m.length ? m.map(x => (x.startsWith('M-') ? -1 : 1) * f.mirror) : []; };
  for (const face of [undefined, 1, -1]) { assert.deepEqual(where({ face }), [1], 'front ' + face); assert.deepEqual(where({ face, back: 1 }), [-1], 'back ' + face); }
  for (const pose of ['sit', 'crouch', 'walk', 'run', 'bow']) { assert.deepEqual(where({ pose, face: 1 }), [], pose + ', turned away'); assert.deepEqual(where({ pose, face: -1 }), [1], pose + ', that side to us'); }
});
test('a microphone is at the mouth when somebody talks into it, and never over the eyes', () => {
  for (const n of ['mic', 'n4mic']) for (const arm of ['hold', 'front', 'chin', 'mouth']) for (const side of ['l', 'r']) for (const face of [undefined, 1, -1]) for (const pose of [undefined, 'sit', 'walk']) {
    const [v] = holding(fig('ken', { hold: [n, side], a: side === 'l' ? `${arm} down` : `down ${arm}`, face, pose })), at = [n, arm, side, face, pose].join(' '), [x, y] = v.hand; assert.ok(Math.hypot(x, y + 96) < 46, 'within reach of the mouth: ' + at); assert.ok(y > -92 && y < -50, 'the hand is below the chin: ' + at);
  }
  const [out] = holding(fig('ken', { hold: ['n4mic', 'r'], a: 'down out' })); assert.ok(out.hand[0] > 40, 'held out to somebody else');
});
test('a pole never crosses the face', () => { // the middle line of the thing, where it's really drawn
  for (const n of ['club', 'mop', 'xn2broom', 'xn2flag']) for (const side of ['l', 'r']) for (const face of [undefined, 1, -1]) for (const pose of [undefined, 'sit', 'walk', 'run']) for (const arm of ['down', 'hold', 'up', 'out', 'wave']) {
    const f = fig('haru', { hold: [n, side], a: side === 'l' ? `${arm} down` : `down ${arm}`, face, pose }), [v] = holding(f), m = v.art().match(/translate\((\S+) (\S+)\) scale\((\S+) 1\) rotate\((\S+)\) scale\((\S+)\) translate\((\S+) (\S+)\)/).slice(1).map(Number), [X, Y, flip, deg, k, tx, ty] = m, [w, h, cx = 0, cy = 0] = v.size, a = deg * Math.PI / 180;
    for (let i = -10; i <= 10; i++) { const x = ((h >= w ? 0 : w * i / 10) + cx + tx) * k, y = ((h >= w ? h * i / 10 : 0) + cy + ty) * k, px = X + (x * Math.cos(a) - y * Math.sin(a)) * flip, py = Y + x * Math.sin(a) + y * Math.cos(a); assert.ok(Math.hypot(px, py + 118) > 19, [n, side, face, pose, arm, Math.round(px), Math.round(py)].join(' ')); }
  }
});
test('with both ears covered there is a hand at each side of the head', () => { for (const pose of [undefined, 'sit', 'crouch', 'walk']) { const [a, b] = ['l', 'r'].map(s => holding(fig('haru', { hold: ['pen', s], a: 'ear ear', pose }))[0].hand); assert.ok(Math.abs(a[0] - b[0]) > 40, `${pose}: ${a} ${b}`); } });
test('a new place can bring its own noise and floor', () => { SET_SOUND.testplace = { noise: 'cafe', floor: 'wood', inside: 1 }; try { assert.equal(placeNoise({ bg: 'testplace', weather: 'rain' }), 'cafe'); assert.equal(footstep('haru', { bg: 'testplace', weather: 'rain' }).name, 'step-wood'); } finally { delete SET_SOUND.testplace; } assert.equal(placeNoise({ bg: 'testplace' }), null); });
test('people on the other platform stand between two yellow lines', () => assert.equal(SET_PLACES.platform(true).split('#FFD15C').length - 1, 2));
test('old Haiiro is smaller than Haiiro, and both have the same voice', () => { const a = made('haiiro'), b = made('haiiroold'); assert.ok(b.size < a.size * .8); assert.equal(a.voice, b.voice); assert.notEqual(draw('haiiro', {}), draw('haiiroold', {})); });
test('an apron is one color from the bib to the hem, whoever wears it', async () => { // the bib used to take the color of the shirt under it
  const { cel } = await import('../client/anime-art.js');
  for (const n of ['haru', 'mei', 'kumada', 'mimi', 'ken', 'jii', 'attendant', 'jun', 'boss', 'umeko']) for (const pose of [undefined, 'sit', 'walk']) {
    const s = cel(fig(n, { wear: 'apron', pose })), bib = s.match(/d="M-[95]-86h[^"]*" fill="([^"]+)"/)?.[1]; assert.equal(bib, '#F0806C', n + ' ' + (pose || 'standing'));
    assert.ok(s.split(`fill="${bib}"`).length > 2, n + ': the skirt has it too'); // bib, straps and skirt
  }
  assert.ok(cel(fig('haru', { wear: 'apron', back: 1 })).includes('M-10-95.500L12-53'), 'straps behind');
});
