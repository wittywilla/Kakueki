// What's heard at My Station: only names from the shared library, and the right one for each person and moment.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
globalThis.window ??= globalThis; globalThis.Audio ??= class { addEventListener() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} }; const add = () => {};
globalThis.document ??= { addEventListener: add, querySelector: () => null, documentElement: { dataset: {}, style: {} }, body: {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener: add }); globalThis.addEventListener ??= add;
const { TRAIN, helloName, feelingName, backgroundAt } = await import('../client/station-sound.js'), { REACTIONS } = await import('../client/react.js'), { WHO } = await import('../client/station-life.js');
// Settled names from the shared library. If one is renamed there, change it here and in station-sound.js.
const SHARED = new Set(['train-pass', 'tune-platform', 'doors', 'char-hello', 'char-happy', 'char-surprised', 'char-puzzled', 'char-giggle', 'char-sleepy', 'robot-beep', 'cat-meow', 'footsteps', 'munch']);
test('every sound has a shared name, for everyone and every reaction', () => {
  for (const n of [...Object.values(TRAIN), ...WHO.map(helloName), ...WHO.flatMap(id => Object.keys(REACTIONS).map(r => feelingName(id, r)).filter(Boolean))]) assert.ok(SHARED.has(n), n);
  for (const [, n] of readFileSync(new URL('../client/station-sound.js', import.meta.url), 'utf8').matchAll(/(?:sfx|cue)\('([^']+)'\)/g)) assert.ok(SHARED.has(n), n);
  assert.equal(helloName('ponkotsu'), 'robot-beep'); assert.equal(feelingName('mimi', 'surprised'), 'char-surprised'); assert.ok(!feelingName('mimi', 'bow'));
});
test('My Station makes no sounds of its own', () => { for (const f of ['station', 'station-scene', 'station-talk', 'station-sound']) assert.ok(!/AudioContext|new Audio\(|createOscillator/.test(readFileSync(new URL(`../client/${f}.js`, import.meta.url), 'utf8')), f); });
test('a background lasts as long as its activity', () => { const x = [{ from: 600, to: 700 }, { from: 660, to: 720, sound: 'festival' }]; assert.equal(backgroundAt(x, 650), null); assert.equal(backgroundAt(x, 660), 'festival'); assert.equal(backgroundAt(x, 720), null); assert.equal(backgroundAt([], 660), null); });
