import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const heard = {}; globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.Audio ??= class {}; globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { hidden: false, addEventListener: (k, f) => (heard[k] = f), createElement: () => ({}) };
// A stand-in for the browser's audio that makes no sound and writes down every note and how strong it is.
let notes = []; const param = () => ({ value: 0, setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime(v) { this.top = v; }, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} }), node = () => ({ gain: param(), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect(to) { return to; }, start(t) { notes.push({ t, f: this.frequency.value }); }, stop() {} });
globalThis.AudioContext = class { currentTime = 0; sampleRate = 8000; state = 'running'; destination = {}; createBuffer() { return { getChannelData: () => new Float32Array(9) }; } resume() {} suspend() {} }; for (const k of ['createGain', 'createBiquadFilter', 'createDynamicsCompressor', 'createWaveShaper', 'createOscillator', 'createBufferSource']) AudioContext.prototype[k] = node;
globalThis.fetch = () => Promise.reject(new Error('off'));
const { FX, cue } = await import('../client/sound.js'), LESSON = ['near', 'miss', 'saved', 'run1', 'run2', 'run3', 'pick', 'place', 'pair', 'depart', 'pass', 'arrived', 'terminus', 'xtick', 'xgo', 'xswitch', 'xpass', 'xrapid', 'xexpress', 'xlimited', 'xbullet'], files = ['learn.js', 'today.js', 'express.js'].map(f => readFileSync(new URL('../client/' + f, import.meta.url), 'utf8')).join('\n');
test('every sound a lesson asks for exists, and is never the same twice running', () => {
  for (const [, n] of files.matchAll(/(?:cue\(|sound: )'(\w+)'/g)) assert.ok(FX[n], n); const c = new AudioContext();
  for (const n of LESSON) { let was = ''; for (let i = 0; i < 20; i++) { notes = []; FX[n](c, node(), 0); const now = notes.map(x => x.f).join(); assert.ok(notes.length && notes.every(x => x.t >= 0 && x.t < 3)); assert.notEqual(now, was, n); was = now; } }
});
test('lesson sounds go through the limiter, and never start over a voice', () => {
  assert.ok(!/AudioContext|createOscillator/.test(files), 'a lesson makes sound some other way'); assert.ok(cue('good') > 0); heard['kk-voice']({ detail: true }); notes = []; assert.equal(cue('near'), 0); assert.equal(notes.length, 0); heard['kk-voice']({ detail: false }); assert.ok(cue('miss') > 0);
});
