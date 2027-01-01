// The story card is pretend money. It can't be owned, and it never touches points.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SHOP } from '../client/shop.js';
globalThis.document ??= { createElement: () => ({ setAttribute() {}, append() {}, querySelector: () => ({}), classList: { add() {} } }), createTextNode: t => t, documentElement: { dataset: {} }, addEventListener() {} };
const file = n => readFileSync(new URL('../client/' + n, import.meta.url), 'utf8');
test('no shop row, gift or card drawing is the story card', () => {
  assert.ok(!SHOP.some(x => x.id === 'story' || /kotokoto|コトコト|story card/i.test(x.name)));
  assert.doesNotMatch(file('card.css'), /\.ic-story/); assert.doesNotMatch(file('card.js'), /コトコト|Kotokoto|^ {2}story:/m);
});
test('the story card never reads or changes points', () => { assert.doesNotMatch(file('story-card.js').replace(/^\/\/.*$/gm, ''), /wallet|points|\bapi\b|\bS\./); });
test('stories never show the personal card', () => {
  for (const n of readdirSync(new URL('../client/', import.meta.url)).filter(x => x.endsWith('.js') && !['card.js', 'app.js', 'ride-play.js', 'ride-rounds.js'].includes(x))) assert.doesNotMatch(file(n), /icCard|NyaPass|ニャパス/, n);
});
