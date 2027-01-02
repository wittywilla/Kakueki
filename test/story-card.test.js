// The story card is pretend money. It can't be owned, and it never touches points.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SHOP } from '../client/shop.js';
globalThis.addEventListener ??= () => {}; globalThis.Audio ??= class { addEventListener() {} };
globalThis.document ??= { createElement: () => ({ setAttribute() {}, append() {}, querySelector: () => ({}), classList: { add() {} } }), createTextNode: t => t, documentElement: { dataset: {} }, addEventListener() {} };
const file = n => readFileSync(new URL('../client/' + n, import.meta.url), 'utf8');
test('no shop row, gift or card drawing is the story card', () => {
  assert.ok(!SHOP.some(x => x.id === 'story' || /kotokoto|コトコト|story card/i.test(x.name)));
  assert.doesNotMatch(file('card.css'), /\.ic-story/); assert.doesNotMatch(file('card.js'), /コトコト|Kotokoto|^ {2}story:/m);
});
test('the story card never reads or changes points', () => { assert.doesNotMatch(file('story-card.js').replace(/^\/\/.*$/gm, ''), /wallet|points|\bapi\b|\bS\./); });
test('stories never show the personal card', () => { // good-pic.js is the collection, where card designs are chosen
  for (const n of readdirSync(new URL('../client/', import.meta.url)).filter(x => x.endsWith('.js') && !['card.js', 'good-pic.js', 'app.js', 'ride-play.js', 'ride-rounds.js'].includes(x))) assert.doesNotMatch(file(n), /icCard|NyaPass|ニャパス/, n);
});
test('the only thing a story saves is its ending, once, for the reward', () => {
  const calls = file('scenes.js').match(/\b(?:api|send)\('[^)]*/g); assert.equal(calls.length, 1); assert.match(calls[0], /^send\('scenes', \{ id, ending/);
  for (const n of readdirSync(new URL('../client/', import.meta.url)).filter(x => /^life(-.*)?\.js$/.test(x))) assert.doesNotMatch(file(n), /\b(?:api|send)\(|\bwallet\b/, n);
});
test('each visit gets a fresh story card, and nothing about it is kept', async () => {
  const src = file('scenes.js'); assert.equal(src.match(/storyCard\(/g).length, 1); assert.match(src, /\n {2}const purse = storyCard\(\{ yen: 5000 \}\)/); // inside the story, never shared between visits
  assert.doesNotMatch(file('story-card.js'), /localStorage|sessionStorage|indexedDB/);
  const { storyCard } = await import('../client/story-card.js'), one = storyCard({ yen: 5000 }), two = storyCard({ yen: 5000 });
  assert.equal(one.spend(4000), true); assert.equal(one.spend(4000), false); assert.equal(one.balance, 1000); assert.equal(two.balance, 5000);
});
