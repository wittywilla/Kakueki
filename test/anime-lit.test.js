// Which words light up together while a line of anime is spoken.
import test from 'node:test'; import assert from 'node:assert/strict';
import { litTogether } from '../client/story-text.js'; import { parseTokens } from '../client/text.js';
const STOP = new Set('は が を に で へ と も の や か ね よ な から まで より です でした ます だ'.split(' '));
// Phrases are made the way jp() makes them: a particle or a mark stays with the word before it.
const words = src => { let phrase = -1, last = 0; return parseTokens(src).map((t, n) => { const joins = phrase >= 0 && (t.punct || STOP.has(t.surface)); if (!joins) { phrase++; } last = phrase; return { n, beats: t.punct ? 1.5 : t.kana.length, word: t.surface, kana: t.kana, punct: !!t.punct, phrase: last }; }); };
const groups = (jp, at, names) => litTogether(words(jp), at, w => names.includes(w)).map(u => u.words.filter(w => !w.punct).map(w => w.word).join(''));
const NAMES = ['ミケ', '大神', 'メイ', '田中'];
test('です lights alone once it is marked', () => {
  assert.deepEqual(groups('ミケ です 。', [['(I) '], ['am', [1]], [' '], ['Mike', [0]]], NAMES), ['ミケ', 'です']);
  assert.deepEqual(groups('駅[えき] の 猫[ねこ] です から 。', [['am', [3]], ['station', [0]], ['cat', [2]]], NAMES), ['駅の', '猫', 'ですから']);
});
test('unmarked です and particles stay with their word', () => assert.deepEqual(groups('猫[ねこ] が 好[す]き です 。', [['cats', [0]], ['like', [2]]], NAMES), ['猫が', '好きです']));
test('a name stays lit with whatever it is called by', () => {
  for (const [jp, want] of [['ミケ さん は 駅[えき] です 。', 'ミケさんは'], ['ミケ くん 、 どうぞ 。', 'ミケくん'], ['メイ ちゃん ！', 'メイちゃん'], ['田中[たなか] 様[さま] 、 どうぞ 。', '田中様'], ['大神[おおがみ] 部長[ぶちょう] 、 どうぞ 。', '大神部長'], ['田中[たなか] 先生[せんせい] の 本[ほん] 。', '田中先生の'], ['駅員[えきいん] さん 、 どうぞ 。', '駅員さん'], ['わたし たち は 駅[えき] です 。', 'わたしたちは'], ['ミミ さん たち は 駅[えき] です 。', 'ミミさんたちは']])
    assert.equal(groups(jp, [['x', [0]]], NAMES)[0], want, jp);
  // Both words marked: they still light as one.
  assert.equal(groups('大神[おおがみ] 部長[ぶちょう] 、 どうぞ 。', [['Section Chief', [1]], ['Ogami', [0]]], NAMES)[0], '大神部長');
});
test('a title without a name in front stands alone', () => {
  assert.deepEqual(groups('新[あたら]しい 部長[ぶちょう] です 。', [['new', [0]], ['manager', [1]], ['is', [2]]], NAMES), ['新しい', '部長', 'です']);
  assert.deepEqual(groups('え 、 先生[せんせい] ？', [['teacher', [2]]], NAMES), ['え', '先生']);
  assert.deepEqual(groups('大[おお]きい 方[ほう] です 。', [['bigger', [0]], ['one', [1]]], NAMES), ['大きい', '方です']);
});
test('every beat of the line is counted once', () => { const w = words('ミケ さん 、 これ は 何[なん] です か 。'), u = litTogether(w, [['what', [5]]], x => NAMES.includes(x)); assert.equal(u.flatMap(x => x.ns).length, w.length); assert.equal(u.reduce((a, x) => a + x.beats, 0), w.reduce((a, x) => a + x.beats, 0)); });
