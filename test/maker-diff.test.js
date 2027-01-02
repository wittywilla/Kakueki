// What the owner sees when two versions of a lesson are compared.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tidy, versions } from '../client/maker-diff.js';

const text = l => l.map(x => x[1]).join(''), only = (l, c) => l.filter(x => x[0] === c).map(x => x[1]);

test('a word is shown with the form\'s own words, never the file\'s codes', () => {
  assert.equal(tidy('一|いち|num|one'), '一 · いち · one · A number');
  assert.match(tidy('飲む|のむ|v5|to drink'), /Something you do \(飲む → 飲みます\)$/);
  assert.equal(tidy('ミケ | Mike | n | mike'), 'ミケ · Mike · mike'); // a voice, not a noun
});

test('only what changed is marked, on each side', () => {
  const [[a], [b]] = versions(['一|いち|num|one'], ['一|いち|num|one, a single one']);
  assert.deepEqual(only(a, 'gone'), []); assert.deepEqual(only(b, 'new'), [', a single one']);
  assert.equal(text(b), '一 · いち · one, a single one · A number');
  const [[c], [d]] = versions(['一|いち|num|one'], ['一|いち|n|one']);
  assert.deepEqual([only(c, 'gone'), only(d, 'new')], [['A number'], ['A thing, person or place']]);
});

test('a change that would be hidden still shows', () => {
  for (const [x, y] of [['- 今日[きょう] は|Today', '- 今日[こんにち] は|Today'], ['- {猫} です|A cat', '- 猫 {です}|A cat'], ['行っ=行く た|Went', '行っ=行う た|Went']]) {
    const [[a], [b]] = versions([x], [y]); assert.notEqual(text(a), text(b)); assert.ok(a.some(p => p[0]) || b.some(p => p[0]));
  }
});

test('lines find their partner, and new or missing ones are marked whole', () => {
  const [a, b] = versions(['駅|えき|n|station', '猫|ねこ|n|cat'], ['犬|いぬ|n|dog', '猫|ねこ|n|a cat', '駅|えき|n|station']);
  assert.deepEqual(a[0].map(x => x[0]), ['']); assert.deepEqual(only(b[1], 'new'), ['a']); assert.equal(b[2][0][0], ''); assert.ok(b[0].some(x => x[0] === 'new'));
  assert.deepEqual(versions([''], ['猫|ねこ|n|cat'])[0], []);
});
