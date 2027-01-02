// Nothing that's held may go through a shoulder, a face or the body, and it must still be in the hand.
import test from 'node:test'; import assert from 'node:assert/strict';
import { holding, placed, NAMES } from '../client/manga-art.js'; import { shapes, gap } from './drawing.js';
const at = (q, who = 'haru') => holding(placed({ cam: 'wide', who: [[who, 170, 'plain', q]] })[0]), over = ([l, t, r, b], [L, T, R, B]) => Math.min(r, R) - Math.max(l, L) > 1 && Math.min(b, B) - Math.max(t, T) > 1;
const ARMS = [undefined, 'hold', 'up', 'out', 'hip', 'wave', 'stop', 'reach', 'point', 'front', 'belly'], POSES = ['stand', 'sit', 'seiza', 'crouch', 'kneel', 'bow', 'jump', 'walk', 'run'], ATFACE = ['front', 'belly'];
const wrong = (v, q) => {
  const say = `${v.n} ${JSON.stringify(q)}`, out = [], [l, t, r, b] = v.box;
  if (v.mic) { if (t < -115) out.push(say + ' covers the eyes'); return out; } // somebody talks into it, so it's right at the mouth
  if (v.long) return out; // an umbrella, a mop or a guitar is held beside or across somebody on purpose
  if (v.arm === 'both' || ATFACE.includes(v.arm)) { if (t < -101) out.push(say + ' covers the chin'); return out; }
  const face = v.side ? [-20, -146, 26, -101] : [-24, -148, 24, -100], shoulders = v.side ? [[-6, -94, 9, -82]] : [[10, -94, 21, -82], [-21, -94, -10, -82]];
  if (over(v.box, face)) out.push(say + ' covers the face'); if (shoulders.some(s => over(v.box, s))) out.push(say + ' goes through a shoulder');
  const [x, y] = v.hand; if (x < l - 7 || x > r + 7 || y < t - 9 || y > b + 9) out.push(say + ' has left the hand'); return out;
};
test('nothing anybody holds goes through a shoulder, the face or the body', () => {
  const bad = []; let n = 0; for (const thing of NAMES.held) for (const hand of ['l', 'r', 'both']) for (const pose of POSES) for (const face of [1, -1]) for (const arm of ARMS) { const q = { hold: [thing, hand], pose, face, ...(arm && { a: hand === 'l' ? arm + ' down' : 'down ' + arm }) }; for (const v of at(q)) { n++; bad.push(...wrong(v, q)); } }
  assert.ok(n > 50000); assert.equal(bad.length, 0, `${bad.length} of ${n}, such as\n` + bad.filter((_, i) => i % Math.ceil(bad.length / 40) === 0).join('\n'));
});
test('the check notices a book behind a shoulder', () => assert.equal(wrong({ n: 'book', arm: 'down', box: [5, -100, 40, -55], hand: [19, -50] }, {}).length, 1));
test('a held thing follows the hand from one pose to the next', () => { const a = { hold: ['stampbook', 'r'] }, path = [0, .25, .5, .75, 1].map(t => at({ ...a, a: 'down hold', mix: { from: a, t } })[0].box[1]); for (let i = 1; i < path.length; i++) assert.ok(path[i] < path[i - 1] + 1 && path[i - 1] - path[i] < 40, path.join(' ')); });
// The box around a broom is full of air, so this looks at the drawing itself: the hand has to be on it, or as near as a hand is wide.
test('the hand is on the drawing of whatever it holds', () => {
  const bad = []; let n = 0; for (const thing of NAMES.held) for (const hand of ['l', 'r']) for (const face of [1, -1]) for (const pose of ['stand', 'sit', 'walk']) for (const arm of ARMS) { const q = { hold: [thing, hand], pose, face, ...(arm && { a: hand === 'l' ? arm + ' down' : 'down ' + arm }) }; for (const v of at(q)) { n++; const art = shapes(v.art()), xs = art.flatMap(s => s.runs.flat().map(a => a[0])), d = gap(art, ...v.hand); if (!(Math.max(...xs) - Math.min(...xs) > 1)) bad.push(`${thing} is too small to see`); else if (d > 11) bad.push(`${thing} ${JSON.stringify(q)} floats ${Math.round(d)} from the hand`); } }
  assert.ok(n > 10000); assert.equal(bad.length, 0, `${bad.length} of ${n}, such as\n` + bad.filter((_, i) => i % Math.ceil(bad.length / 30) === 0).join('\n'));
});
test('that check reads a drawing properly', () => { const a = shapes('<g transform="translate(10 0) scale(2)"><path d="M0 0v-20" fill="none" stroke="#000" stroke-width="2"/><circle cx="0" cy="-30" r="5" fill="#fff"/></g>'); assert.equal(gap(a, 10, -20), 0); assert.equal(gap(a, 10, -60), 0); assert.ok(Math.abs(gap(a, 22, -20) - 10) < .01); });
test('nobody has a face on the back of the head, and the bald have their hair there too', async () => { const { cel } = await import('../client/anime-art.js'); for (const who of ['haru', 'kumada', 'mimi', 'jii', 'gran']) { const art = q => cel(placed({ cam: 'wide', who: [[who, 170, 'happy', q]] })[0]); assert.ok(art({}).includes('f-mouth'), who); assert.ok(!art({ back: 1 }).includes('f-mouth'), who); } assert.match(cel(placed({ cam: 'wide', who: [['jii', 170, 'plain', { back: 1 }]] })[0]), /M-22-14q5 13/); });
test('from behind, something in both hands is on the far side of the body', async () => { const { cel } = await import('../client/anime-art.js'), order = back => { const art = cel(placed({ cam: 'wide', who: [['mimi', 170, 'plain', { back, hold: ['stampbook', 'both'] }]] })[0]); return art.indexOf('data-big') < art.indexOf('f-head'); }; assert.equal(order(1), true); assert.equal(order(0), false); });
