import test from 'node:test'; import assert from 'node:assert/strict';
import { conjugate as c, formsFor, skipped, FORMS, formNote, alsoRight } from '../client/conj.js'; import { loadContent } from '../server/content.js';
const words = loadContent('/nonexistent').items.filter(i => i.kind === 'vocab' && (['v1', 'v5', 'vk', 'adj-i', 'adj-na'].includes(i.pos) || (i.pos === 'vs' && i.kana.endsWith('する')))), by = w => words.find(i => i.word === w);
test('conjugation', () => {
  const t = [['のむ', 'v5', { polite: 'のみます', te: 'のんで', past: 'のんだ', neg: 'のまない', can: 'のめる', let: 'のもう', if: 'のめば', chau: 'のんじゃう' }], ['いく', 'v5', { te: 'いって', past: 'いった', neg: 'いかない' }], ['かう', 'v5', { neg: 'かわない', te: 'かって', let: 'かおう' }], ['ある', 'v5', { neg: 'ない', pastNeg: 'なかった' }], ['たべる', 'v1', { can: 'たべられる', chau: 'たべちゃう', let: 'たべよう' }], ['くる', 'vk', { neg: 'こない', polite: 'きます', if: 'くれば' }], ['する', 'vs', { polite: 'します', neg: 'しない', can: 'できる' }], ['いらっしゃる', 'v5', { polite: 'いらっしゃいます' }], ['およぐ', 'v5', { te: 'およいで', past: 'およいだ' }], ['いい', 'adj-i', { adjNeg: 'よくない', adjPast: 'よかった' }], ['かわいい', 'adj-i', { adjNeg: 'かわいくない' }], ['しずか', 'adj-na', { adjNeg: 'しずかじゃない', adjAdv: 'しずかに' }]];
  for (const [k, p, want] of t) for (const [f, v] of Object.entries(want)) assert.equal(c(k, p)[f], v, k + ' ' + f);
});
test('the workshop never asks for a form nobody says', () => {
  const never = { ある: 'can want let chau', できる: 'can want let', 分かる: 'can want let', 要る: 'can want let', 見える: 'can want let', 聞こえる: 'can want let', くれる: 'can want let', くださる: 'can want let chau', いらっしゃる: 'can want let chau', 降る: 'can want let', 晴れる: 'can want let', 達する: 'can', 知る: 'can', 死ぬ: 'want let can', 結構: 'adjAdv', 大丈夫: 'adjAdv', 大好き: 'adjAdv', 嫌い: 'adjAdv', 同じ: 'adjAdv adjSugi', だめ: 'adjAdv' };
  for (const [w, forms] of Object.entries(never)) { assert.ok(by(w), w); for (const f of forms.split(' ')) assert.ok(!(f in formsFor(by(w))), `${w} ${f}`); }
  for (const [w, set] of skipped) { assert.ok(by(w), `${w} isn't a verb or adjective in the course`); for (const f of set) assert.ok(f in FORMS, f); }
  for (const w of ['いる', '開ける', '行く', '静か', '食べる']) assert.equal(skipped.has(w), false, w + ' keeps every form');
});
test('every verb and adjective still has something to ask, with a note, and the other right answers are taken', () => {
  for (const v of words) {
    const f = formsFor(v), basic = ['polite', 'te', 'past', 'adjPast', 'adjTe', 'adjAdv'].filter(k => k in f); assert.ok(basic.length, v.word);
    for (const k in f) { assert.match(f[k], /^[ぁ-ゖァ-ヺー]+$/, `${v.word} ${k}`); assert.ok(formNote(v, k), v.word); for (const a of alsoRight(v, k)) assert.notEqual(a, f[k]); }
  }
  assert.equal(formsFor(by('ない')).adjSugi, 'なさすぎる'); assert.equal(formsFor(by('少ない')).adjSugi, 'すくなすぎる'); assert.deepEqual(alsoRight(by('持ってくる'), 'can'), ['もってこれる']); assert.match(formNote(by('行く'), 'te'), /exception/);
});
