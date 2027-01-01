// The note about the device's motion setting: the right steps for the right device, and never in the way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.Audio ??= class { addEventListener() {} setAttribute() {} };
globalThis.document ??= { createElement: () => ({ style: {}, classList: { add() {}, toggle() {} }, setAttribute() {}, append() {}, addEventListener() {} }), addEventListener() {}, documentElement: { dataset: {}, style: {} } }; globalThis.addEventListener ??= () => {};
const { systemOf, stepsFor, SYSTEMS, quiet } = await import('../client/motion.js');
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15';

test('each device gets its own steps', () => {
  assert.deepEqual(systemOf(MAC, 0), ['mac']); assert.deepEqual(systemOf(MAC, 5), ['ipad'], 'an iPad says it is a Mac');
  for (const [ua, want] of [['Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)', ['iphone']], ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', ['windows']], ['Mozilla/5.0 (Linux; Android 10; K)', ['android']], ['Mozilla/5.0 (X11; CrOS x86_64 14541.0.0)', ['chromebook']], ['Mozilla/5.0 (X11; Linux x86_64; rv:140.0)', ['gnome', 'kde']], ['something else', []]]) assert.deepEqual(systemOf(ua, 0), want, ua);
});
test('the last step goes the right way', () => {
  for (const k of ['mac', 'iphone', 'ipad', 'android', 'chromebook', 'gnome']) { assert.match(stepsFor(k).at(-1), /^Turn off (Reduce|Remove)/, k); assert.match(stepsFor(k, false).at(-1), /^Turn on (Reduce|Remove)/, k); }
  assert.match(stepsFor('windows').at(-1), /^Turn on Animation/); assert.match(stepsFor('kde').at(-1), /away from Instant/); for (const s of Object.values(SYSTEMS)) assert.ok(s[2].length >= 2);
});
test('it stays away from lessons, tests and setup', () => {
  for (const h of ['', '#/', '#/games', '#/settings', '#/station/n5-1']) assert.ok(quiet(h), h);
  for (const h of ['#/welcome', '#/placement', '#/tour', '#/exam/N5', '#/test/kanji', '#/talk/n5-hello', '#/play/konbini', '#/read/x', '#/server']) assert.ok(!quiet(h), h);
});
test('what the app opens offline includes the new files', () => { const sw = readFileSync(new URL('../client/sw.js', import.meta.url), 'utf8'); for (const f of ['react.js', 'riders.js', 'life.js', 'motion.js', 'motion.css']) assert.ok(sw.includes(`'/${f}'`), f); });
