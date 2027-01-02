// Reactions: every name works on everyone, nobody is unkind, they vary, and passengers are seated before the train goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REACTIONS, SETS, choose, feeling, face, readFace, handsFull } from '../client/react.js';
import { animal, frame } from '../client/art.js';
import { sitDown, nextMove } from '../client/riders.js';
import { parseTalks } from '../server/talks.js';
const faces = s => [...s.matchAll(/data-face="([^"]+)"/g)].map(m => readFace(m[1]));

test('every reaction can be drawn on everyone', () => {
  const all = ['shiba', 'penguin', 'rabbit', 'bear', 'tanuki', 'redpanda'].map(k => animal(k, 0, 0)).concat(['penda', 'ponkotsu', 'maimai'].map(staff => frame('station-platform', { staff, weather: 'sun' })));
  for (const s of all) { const [f] = faces(s); assert.ok(f && f.mark && f.fur.startsWith('#')); for (const k of Object.keys(REACTIONS)) { const d = face(k, f); assert.doesNotMatch(d, /undefined|NaN/, k); assert.equal(d.split(/<g[\s>]/).length, d.split('</g>').length); } }
});
test('the names at the top of the file are the real ones', () => {
  const top = readFileSync(new URL('../client/react.js', import.meta.url), 'utf8').split('\nexport')[0], mascot = readFileSync(new URL('../client/mascot.js', import.meta.url), 'utf8');
  for (const [k, q] of Object.entries(REACTIONS)) { assert.match(top, new RegExp(`\\b${k}\\b`)); assert.match(mascot, new RegExp(`\\b${q.mike}: '`), `Mike can't look ${q.mike}`); }
});
test('a wrong answer only ever gets kindness', () => {
  for (const set of ['wrong', 'almost']) for (const k of SETS[set]) assert.ok(['encourage', 'tilt', 'nod', 'thinking'].includes(k), k);
  assert.ok(!Object.keys(REACTIONS).some(k => /sad|angry|cry|cross/.test(k)));
});
test('ten right answers in a row look different', () => {
  const ten = Array.from({ length: 10 }, () => choose('right')); ten.slice(1).forEach((k, i) => assert.notEqual(k, ten[i])); assert.ok(new Set(ten).size >= 4);
  const train = []; for (let i = 0; i < 4; i++) train.push(choose('right', train)); assert.equal(new Set(train).size, 4, 'people side by side do different things');
});
test('a line gets a fitting reaction, or none', () => {
  for (const [en, want] of [["I'm sorry I was late.", 'shy'], ['What?! Really?', 'surprised'], ['Oh no, I left my bag on the train.', 'worried'], ["You're a lifesaver! To the meeting room, please.", 'relieved'], ['Good morning.', 'wave'], ['This is delicious.', 'love'], ['Congratulations!', 'cheer'], ['Where is it?', 'tilt'], ['It is on platform three.', null]]) assert.equal(feeling(en), want, en);
  assert.equal(feeling('Good morning.', 'worried'), 'worried'); assert.equal(feeling('Good morning.', 'none'), null);
});
test('stories can say how someone feels, and a wrong name is caught', () => {
  const people = { 佐藤: {}, ミケ: {} }, talk = more => parseTalks(`@ x | N5/A | はい | Yes | say yes | park-room\n佐藤> はい 。|Yes.${more}\nミケ> はい 。|Yes.\n? What? | a | b | c`, { people })[0].lines[0];
  assert.equal(talk('').feel, undefined); assert.equal(talk(' | surprised').feel, 'surprised'); assert.equal(talk(' | none').feel, 'none'); assert.throws(() => talk(' | furious'), /no reaction "furious"/);
});
test('everyone is in their seat within a second, and not all at once', () => {
  for (let i = 0; i < 500; i++) { const plan = sitDown([0, -85, 170, 60, -170, 25]); for (const { delay, ms } of plan) assert.ok(delay >= 0 && ms > 0 && delay + ms < 1000); assert.ok(new Set(plan.map(p => p.delay + p.ms)).size > 2); }
});
test('nobody walks into a place that\'s taken', () => {
  const spots = [47, 132, 217], a = { spot: 0 }, b = { spot: 1 }, kinds = new Set();
  for (let i = 0; i < 400; i++) { const [what, to] = nextMove(a, [a, b], spots); kinds.add(what); if (what === 'walk') assert.equal(to, 2); if (what === 'swap') assert.equal(to, b); } assert.deepEqual([...kinds].sort(), ['look', 'swap', 'walk']);
  b.busy = true; for (let i = 0; i < 200; i++) assert.notEqual(nextMove(a, [a, b], spots)[0], 'swap');
});

test('nobody waves, claps or cheers with their hands full', () => {
  for (const k of Object.keys(REACTIONS)) { const full = handsFull(k, true); assert.ok(!REACTIONS[full].paws, k); assert.equal(handsFull(k, false), k); if (!REACTIONS[k].paws) assert.equal(full, k); }
});
