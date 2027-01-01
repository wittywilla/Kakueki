import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shape, align, grade } from '../client/ear.js';

// Made-up "voices": each sound is two steady tones over a buzz, so the grader can be tested without any recordings.
const SOUNDS = { a: [750, 1200], i: [300, 2300], u: [350, 1300], e: [480, 1900], o: [480, 850] };
const voice = (word, { pitch = 120, size = 1, slow = 1, seed = 1, rise = 0 } = {}) => {
  const each = Math.round(2400 * slow), out = new Float32Array(each * word.length + 8000); let ph = 0;
  [...word].forEach((c, w) => { const [f1, f2] = SOUNDS[c]; for (let i = 0; i < each; i++) { const t = i / each, p = pitch * 2 ** (rise * (w + t) / word.length / 12); ph += p / 16000; let s = 0; for (let k = 1; k < 40; k++) { const f = k * p; s += Math.sin(2 * Math.PI * k * ph) * (Math.exp(-(((f - f1 * size) / 130) ** 2)) + .6 * Math.exp(-(((f - f2 * size) / 180) ** 2)) + .01); } out[4000 + w * each + i] = s * .12 * Math.min(1, t * 8, (1 - t) * 8); } });
  let r = seed; return out.map(x => { r = (r * 16807) % 2147483647; return x + (r / 2147483647 - .5) * .0008; });
};
const ref = shape(voice('aiueo')), others = ['oeiua', 'uaoie', 'eoaiu', 'iuoea', 'ueioa', 'oaeui'].map(w => shape(voice(w)));

test('the right line is clear, even from a different, slower voice', async () => {
  assert.equal((await grade(voice('aiueo', { seed: 9 }), ref, others)).grade, 'clear');
  assert.equal((await grade(voice('aiueo', { pitch: 190, size: 1.12, slow: 1.35, seed: 5 }), ref, others)).grade, 'clear');
});
test('a different line, silence and a far too long answer are not', async () => {
  assert.equal((await grade(voice('oeiua', { pitch: 180, seed: 3 }), ref, others)).grade, 'off');
  assert.equal((await grade(new Float32Array(24000), ref, others)).grade, 'quiet');
  assert.equal((await grade(voice('aiueoaiueoaiueoaiueo'), ref, others)).grade, 'off');
});
test('the two voices are lined up from start to end, and the melody follows the speaker', async () => {
  const me = shape(voice('aiueo', { slow: 1.3, rise: 7 })), { path } = align(me.rows[0], ref.rows[0]);
  assert.deepEqual(path[0], [0, 0]); assert.deepEqual(path.at(-1), [me.rows[0].length - 1, ref.rows[0].length - 1]);
  for (let i = 1; i < path.length; i++) assert.ok(path[i][0] >= path[i - 1][0] && path[i][1] >= path[i - 1][1]);
  const g = await grade(voice('aiueo', { slow: 1.3, rise: 7 }), ref, others), sung = g.melody.map(x => x[1]).filter(x => x !== null); assert.ok(sung.at(-1) - sung[0] > 4, 'a rising voice should draw a rising line');
});
test('a very quiet microphone is still graded, as long as the voice stands out', async () => {
  for (const by of [.02, .005]) { const g = await grade(voice('aiueo', { seed: 4 }).map(x => x * by), ref, others); assert.equal(g.grade, 'clear', String(by)); }
  let r = 7; assert.equal((await grade(new Float32Array(24000).map(() => { r = (r * 16807) % 2147483647; return (r / 2147483647 - .5) * .004; }), ref, others)).grade, 'quiet', 'a quiet room isn\'t a voice');
});
test('a blocked microphone gets advice for where Kakueki is running', async () => {
  const { S } = await import('./lesson-kit.js'), { blocked } = await import('../client/speak.js'), was = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), said = () => [blocked()].flat().map(x => x?.textContent ?? x).join('');
  const on = platform => Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { platform, maxTouchPoints: 0, userAgent: 'AppleWebKit' } });
  try {
    S.user = { desktop: true }; on('MacIntel'); assert.match(said(), /System Settings > Privacy & Security > Microphone, then open/); on('Win32'); assert.match(said(), /Privacy & security > Microphone, turn on microphone access for desktop apps/); on('Linux x86_64'); assert.match(said(), /sound settings/);
    for (const p of ['MacIntel', 'Win32', 'Linux x86_64']) { on(p); assert.doesNotMatch(said(), /browser|this site/); } S.user = { inside: true }; assert.match(said(), /your device's settings/); S.user = { desktop: false }; assert.match(said(), /your browser's settings/);
  } finally { Object.defineProperty(globalThis, 'navigator', was); }
});
