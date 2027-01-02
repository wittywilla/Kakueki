// The sounds of an episode: every name can be played, every place has a background, and little things stay little.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseStories } from '../client/story-text.js';
import { BACKGROUNDS, FIGURES, REACTIONS, NOISES } from '../client/story-names.js';
import { SOUNDS } from '../client/sound-list.js';
import { noiseAt, placeNoise, footstep, reaction, rustle, covered } from '../client/anime-sound.js';
const DIR = new URL('../client/anime/', import.meta.url), src = fs.readFileSync(new URL('../client/sound.js', import.meta.url), 'utf8'), part = (a, b) => src.slice(src.indexOf(a), src.indexOf(b)), FX = part('export const FX', '// Background noise:'), BEDS = part('export const BEDS', 'function ready');
const plays = n => SOUNDS.some(s => s.name === n && s.group !== 'Background') || new RegExp(`(^|[\\s{,'])${n}'?: `).test(FX), runs = n => n === 'none' || SOUNDS.some(s => s.name === n && s.group === 'Background') || new RegExp(`\\s'?${n}'?: \\{ bed`).test(BEDS);
const episodes = fs.readdirSync(DIR).filter(f => /^n.*-\d+\.txt$/.test(f)).map(f => [f, parseStories(fs.readFileSync(new URL(f, DIR), 'utf8')).stories[0]]);

test('footsteps, reactions and backgrounds all have a sound that exists', () => {
  for (const who of FIGURES) for (const bg of BACKGROUNDS) for (const run of [true, false]) { const s = footstep(who, { bg }, run); assert.ok(plays(s.name), s.name); assert.ok(s.soft < 1); }
  for (const r of REACTIONS) for (const who of ['haru', 'mike', 'ponkotsu']) assert.ok(plays(reaction(r, who).name), r);
  for (const n of NOISES) assert.ok(runs(n), n); for (const bg of BACKGROUNDS) { const n = placeNoise({ bg }); if (n) assert.ok(NOISES.includes(n), n); }
});
test('rain is heard outside and not in a room', () => { assert.equal(placeNoise({ bg: 'station', weather: 'rain' }), 'rain'); assert.equal(placeNoise({ bg: 'room', weather: 'rain' }), 'home'); assert.equal(placeNoise({ bg: 'tone' }), null); });
test('a chosen background lasts until the next one or the next place, and silence can be chosen', () => {
  const n = name => ({ t: 'noise', name }), x = (bg, ...steps) => ({ bg, steps }), all = [x('station'), x('station', n('none')), x('gate'), x('tabletop'), x('room'), x('room', { t: 'wait' }, n('wind'))];
  assert.deepEqual(all.map((_, i) => noiseAt(all, i)), ['platform', 'platform', 'none', 'none', 'home', 'home']); assert.equal(noiseAt(all, 5, 2), 'wind'); assert.equal(noiseAt(all, 5, 1), 'home');
});
test('only a real change makes a sound, and a script\'s own sound takes its place', () => {
  assert.equal(rustle({}, { mood: 'sad' }), null); assert.equal(rustle({}, { hold: ['memo', 'both'] }).name, 'paper'); assert.equal(rustle({ hold: ['memo', 'both'] }, { hold: ['memo', 'r'] }), null); assert.equal(rustle({ hold: ['bento', 'r'] }, {}).name, 'put-down'); assert.equal(rustle({}, { pose: 'sit' }).name, 'cloth');
  assert.ok(covered([{ t: 'fig' }, { t: 'sound' }], 0)); assert.ok(!covered([{ t: 'fig' }, { t: 'say' }], 0));
});
for (const [f, m] of episodes) test(`${f}: most scenes have something to hear`, () => {
  const scenes = [...m.scenes, ...(m.endings || []).flatMap(e => e.scenes), ...(m.always?.scenes || [])], heard = scenes.filter((x, i) => noiseAt(scenes, i, x.steps.length) !== 'none' || x.steps.some(t => t.t === 'sound')); assert.ok(heard.length >= scenes.length * .75, `${heard.length} of ${scenes.length}`);
});
test('each kind of sound has one level, in one place, and it reaches everything of that kind', async () => {
  globalThis.Audio ??= class {}; globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.document ??= { addEventListener() {}, createElement: () => ({}) };
  const { LEVELS, footstep, reaction, rustle } = await import('../client/anime-sound.js'), { louder } = await import('../client/sound.js'), was = { ...LEVELS };
  try { Object.assign(LEVELS, { footsteps: 3, reactions: 4, handling: 5, backgrounds: 6 }); assert.equal(footstep('haru', { bg: 'room' }).more, 3); assert.equal(reaction('happy', 'haru').more, 4); assert.equal(rustle({}, { hold: ['stampbook', 'r'] }).more, 5); assert.equal(rustle({}, {}), null); } finally { Object.assign(LEVELS, was); }
  assert.equal(louder(0), 1); assert.ok(Math.abs(louder(6) - 2) < .01); const js = (await import('node:fs')).readFileSync(new URL('../client/anime.js', import.meta.url), 'utf8'); assert.match(js, /ambience\(n === 'none' \? null : n, LEVELS\.backgrounds\)/);
});
