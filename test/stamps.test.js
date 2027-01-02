import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { QUESTS } from '../client/quests.js';
import { STAMPS } from '../client/express-rules.js';
import { stampsOf, stampArt, howEarned } from '../client/stamps.js';
const dir = new URL('../content/', import.meta.url);
const reading = readdirSync(dir).filter(f => /^journeys.*\.txt$/.test(f)).flatMap(f => [...readFileSync(new URL(f, dir), 'utf8').matchAll(/^@ (\S+) \| quest /gm)].map(m => m[1]));

test('every side quest ending and reading quest has its own stamp', () => {
  for (const q of QUESTS) assert.deepEqual(Object.keys(stampsOf(q.id)).sort(), Object.keys(q.endings).sort(), q.id);
  assert.deepEqual(Object.keys(stampsOf('express')).sort(), [...STAMPS].sort()); assert.ok(reading.length); assert.deepEqual(Object.keys(stampsOf('read')).sort(), reading.sort());
});
test('every graded test has three stamps for timed finishes, and the overall test has one', () => assert.deepEqual(Object.keys(stampsOf('graded')), ['N5', 'N4', 'N3', 'N2', 'N1'].flatMap(l => ['finish', 'pass', 'top'].map(k => `${l}-${k}`)).concat('ALL-finish')));
test('no two stamps share a picture, and each says how it was earned', () => {
  const all = [...QUESTS.map(q => q.id), 'read', 'express', 'graded'].flatMap(q => Object.entries(stampsOf(q)).map(([k, [how, art]]) => ({ q, k, how, art })));
  assert.equal(new Set(all.map(x => x.art)).size, all.length); assert.equal(new Set(all.map(x => x.how)).size, all.length);
  for (const { q, k, how } of all) { assert.match(how, /^[A-Z].*[^.]$/); assert.equal(howEarned(q, k), how); assert.doesNotMatch(stampArt(q, k), /NaN|undefined|\[object/); }
});
test('a stamp you have not earned gives nothing away', () => { assert.ok(!stampArt('a-supa', 'bargain', false).includes('半額')); });
