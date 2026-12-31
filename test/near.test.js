import test from 'node:test'; import assert from 'node:assert/strict'; import { closeTo, closeOrder, edits } from '../client/near.js';
test('near misses get another go, and different words do not', () => {
  assert.equal(edits('ab', 'ba'), 1);
  for (const [typed, want] of [['せんせ', 'せんせい'], ['おばさん', 'おばあさん'], ['がつこう', 'がっこう'], ['がこう', 'がっこう']]) assert.ok(closeTo(typed, [want]), typed);
  for (const [typed, want] of [['いけ', 'いく'], ['ねこ', 'いぬ'], ['せんせい', 'せんせい'], ['でんしゃ', 'くるま'], ['かつご', 'がっこう']]) assert.ok(!closeTo(typed, [want]), typed);
  assert.ok(closeTo('sho', ['shi'], true)); assert.ok(!closeTo('ka', ['ki'], true));
  assert.ok(closeTo('わたしはがくせです', ['わたしはがくせいです'])); assert.ok(!closeTo('わたしはせんせいです', ['わたしはがくせいです']));
});
test('two swapped words count as close', () => { assert.ok(closeOrder(['a', 'b', 'c'], ['b', 'a', 'c'])); assert.ok(!closeOrder(['a', 'b', 'c'], ['b', 'c', 'a'])); assert.ok(!closeOrder(['a', 'b'], ['b', 'a'])); });
test('every announcement can be read, and asks only for words the course teaches', async () => {
  const { LINES_ON_BOARD } = await import('../client/announce.js'), { loadContent } = await import('../server/content.js'), { parseTokens, plain } = await import('../client/text.js'), words = new Set(loadContent('/nonexistent').items.map(i => i.word));
  for (const [jp, en, needs] of LINES_ON_BOARD) { assert.ok(en && !/[=[\]]/.test(plain(jp)), jp); for (const w of needs) { assert.ok(words.has(w), w); assert.ok(parseTokens(jp).some(t => t.lemma === w), `${w} in ${jp}`); } }
});
