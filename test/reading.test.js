// Reading aloud, with a stand-in for the browser's player that can forget to say a clip has ended.
import test, { mock } from 'node:test'; import assert from 'node:assert/strict';
let p; globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.Audio = class { constructor() { p = this; } currentTime = 0; duration = NaN; readyState = 0; paused = true; ended = false; async play() { this.paused = false; } pause() { this.paused = true; } };
globalThis.localStorage = { getItem: () => null, setItem() {} }; globalThis.document = { hidden: false, addEventListener() {}, dispatchEvent() {}, createElement: () => ({}) }; globalThis.CustomEvent ??= class {};
globalThis.fetch = async () => new Response(JSON.stringify({ voices: [{ id: 0, name: 'Kakueki', recorded: true }], listen: false }), { headers: { 'content-type': 'application/json' } });
const { S, findVoices, speak, hush } = await import('../client/core.js'); S.user = {}; S.settings = { rate: 1 }; await findVoices(); mock.timers.enable({ apis: ['setInterval'] });
const settle = async () => { for (let i = 0; i < 9; i++) await null; }, start = async () => { const l = { r: undefined }; Object.assign(p, { currentTime: 0, duration: NaN, readyState: 0, ended: false }); speak('はい').then(r => { l.r = r; }); await settle(); return l; };
const pass = async (secs, each = () => {}) => { for (let i = 0; i < secs * 4; i++) { each(); mock.timers.tick(250); } await settle(); }, play = () => { p.currentTime = Math.min(p.duration, p.currentTime + .25); };
test('a clip that says it has ended moves on at once', async () => { const l = await start(); p.onended(); await settle(); assert.equal(l.r, true); });
test('one that never says so moves on a second after its end, and not before', async () => {
  const l = await start(); Object.assign(p, { duration: 2, readyState: 4 }); await pass(1.75, play); assert.equal(l.r, undefined); await pass(.5, play); assert.equal(l.r, undefined); await pass(1.25); assert.equal(l.r, true); assert.ok(p.paused);
});
test('a long clip is never cut off', async () => { const l = await start(); Object.assign(p, { duration: 90, readyState: 4 }); await pass(88, play); assert.equal(l.r, undefined); hush(); await settle(); assert.equal(l.r, false); });
test('one that sticks halfway moves on after six seconds', async () => { const l = await start(); Object.assign(p, { duration: 9, readyState: 4 }); await pass(2, play); await pass(5); assert.equal(l.r, undefined); await pass(2); assert.equal(l.r, true); });
test('a slow connection or a pause is waited for', async () => {
  const l = await start(); await pass(60); assert.equal(l.r, undefined); Object.assign(p, { duration: 9, readyState: 4 }); await pass(2, play); p.readyState = 2; await pass(60); Object.assign(p, { readyState: 4, paused: true }); await pass(60); assert.equal(l.r, undefined); p.onended(); await settle(); assert.equal(l.r, true);
});
test('a line that was cut off leaves the next one alone', async () => { const a = await start(); hush(); await settle(); assert.equal(a.r, false); const b = await start(); Object.assign(p, { duration: 9, readyState: 4 }); await pass(7, play); assert.equal(b.r, undefined); p.onended(); await settle(); assert.equal(b.r, true); });
