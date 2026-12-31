import test from 'node:test'; import assert from 'node:assert/strict';
import { conjugate as c } from '../client/conj.js';
test('conjugation', () => {
  const t = [['のむ', 'v5', { polite: 'のみます', te: 'のんで', past: 'のんだ', neg: 'のまない', can: 'のめる', let: 'のもう', if: 'のめば', chau: 'のんじゃう' }], ['いく', 'v5', { te: 'いって', past: 'いった', neg: 'いかない' }], ['かう', 'v5', { neg: 'かわない', te: 'かって', let: 'かおう' }], ['ある', 'v5', { neg: 'ない', pastNeg: 'なかった' }], ['たべる', 'v1', { can: 'たべられる', chau: 'たべちゃう', let: 'たべよう' }], ['くる', 'vk', { neg: 'こない', polite: 'きます', if: 'くれば' }], ['する', 'vs', { polite: 'します', neg: 'しない', can: 'できる' }], ['いらっしゃる', 'v5', { polite: 'いらっしゃいます' }], ['およぐ', 'v5', { te: 'およいで', past: 'およいだ' }], ['いい', 'adj-i', { adjNeg: 'よくない', adjPast: 'よかった' }], ['かわいい', 'adj-i', { adjNeg: 'かわいくない' }], ['しずか', 'adj-na', { adjNeg: 'しずかじゃない', adjAdv: 'しずかに' }]];
  for (const [k, p, want] of t) for (const [f, v] of Object.entries(want)) assert.equal(c(k, p)[f], v, k + ' ' + f);
});
