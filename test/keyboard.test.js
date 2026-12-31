import test from 'node:test'; import assert from 'node:assert/strict';
import { cycle, flickDir, dictionary, candidates, sameText } from '../client/ime.js'; import { loadContent } from '../server/content.js';
const items = loadContent('/tmp/none').items, dict = dictionary(items), c = k => candidates(k, dict).map(x => x.t);
test('the marks key steps through voiced and small kana', () => { assert.equal(['は', 'ば', 'ぱ', 'つ', 'っ', 'づ', 'カ', 'ん'].map(cycle).join(''), 'ばぱはっづつガん'); });
test('flicks go the right way', () => assert.deepEqual([[0, 0], [-30, 5], [3, -40], [40, 0], [0, 40]].map(p => flickDir(...p)), [0, 1, 2, 3, 4]));
test('kana turns into kanji, including changed verbs, without finishing words', () => {
  assert.ok(c('えき').includes('駅')); assert.ok(c('たべます').includes('食べ')); assert.ok(c('まちました').includes('待')); assert.ok(!c('え').includes('駅')); assert.ok(c('てれび').includes('テレビ'));
});
test('every grammar example can be typed in kanji or kana', () => {
  for (const g of items.filter(i => i.kind === 'grammar')) for (const e of g.examples) { const src = e.jp.replace(/[{}]/g, ''), kanji = src.replace(/=:[\x20-\x7E]*?(?= [^\x20-\x7E]|$)/g, '').split(' ').map(t => t.split('=')[0]).join(''), kana = kanji.replace(/[\u3400-\u9FFF々〆ヶ]+\[([^\]]+)\]/g, '$1');
    assert.ok(sameText(e.jp, kanji.replace(/\[[^\]]+\]/g, '')), e.jp); assert.ok(sameText(e.jp, kana), e.jp); assert.ok(!sameText(e.jp, kana + 'ね')); }
});
