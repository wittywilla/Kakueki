// The arcade games: one right answer each, wrong answers that could be mistaken for it, and readings on everything.
import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.ResizeObserver ??= class { observe() {} }; globalThis.matchMedia ??= () => ({ matches: true, addEventListener() {} }); globalThis.location ??= { hash: '' };
const { S, content } = await import('./lesson-kit.js'); S.settings = {};
const { P, LIKE_H, LIKE_M, LIKE_P, nearPrice } = await import('../client/games.js'), { readable, unmarked, realToo, D } = await import('../client/drills.js'), { CALLS, MINUTES } = await import('../client/announce.js'), geo = await import('../client/geo-ask.js');
const bare = s => /[㐀-鿿々]/.test(s.replace(/[㐀-鿿々]+\[[ぁ-ゖ]+\]/g, ''));

test('switch the track never offers は and が together, and has three different wrong answers', () => {
  for (const [jp, en, wrong, is] of P) { const ans = /\{(.)\}/.exec(jp)[1], all = [ans, ...wrong]; assert.equal(new Set(all).size, 4, jp); assert.ok(!(all.includes('は') && all.includes('が')), jp); assert.ok(en && is, jp); }
});
test('departures: three wrong answers near the right one, whatever is called', () => {
  for (let h = 4; h <= 12; h++) assert.equal(new Set([h, ...LIKE_H[h]]).size, 3); for (const m of MINUTES) { assert.equal(new Set([m, ...LIKE_M[m]]).size, 3, `${m}`); for (const x of LIKE_M[m]) assert.ok(MINUTES.includes(x)); }
  for (let p = 1; p <= 14; p++) { assert.equal(new Set([p, ...LIKE_P[p]]).size, 4, `${p}`); for (const x of LIKE_P[p]) assert.ok(x >= 1 && x <= 14); }
  for (let n = 12; n <= 98; n++) for (const k of [10, 100]) assert.ok(new Set(nearPrice(n * k)).size >= 3, `${n * k}: ${nearPrice(n * k)}`);
  assert.equal(CALLS.time[1](10, 30), '次の電車は、10時30分発です。'); assert.equal(CALLS.time[0](10, 30), '次の電車は、10時半です。');
});
test('a wrong reading is never another real reading of the same word', () => {
  for (const p of content.places.filter(x => !x.quiet)) { const w = geo.misread(p); assert.ok(!w.includes(p.kana)); for (const r of geo.REAL[p.word] || []) assert.ok(!w.includes(r), `${p.word}: ${r}`); }
  assert.ok(geo.misread(content.places.find(p => p.word === '茨城県')).slice(0, 3).includes('いばらぎけん')); assert.ok(realToo('本当', 'ほんと'));
});
test('situations: readings on every kanji in the scene and the answers, and plain text for the answer line', () => {
  for (const s of content.situations) { assert.ok(!bare(s.scene), s.id); for (const [t] of s.options) assert.ok(!bare(t), `${s.id}: ${t}`); assert.ok(!/[\[\]]/.test(s.options.map(o => unmarked(o[0])).join(''))); }
  assert.equal(unmarked('Reply 「 了解[りょうかい] ！ また 今度[こんど] ね 」 and leave it.'), 'Reply 「了解！また今度ね」 and leave it.'); assert.equal(readable('no Japanese').textContent, 'no Japanese');
});
test('the map in words: every prefecture is somewhere of its own, and never named', () => {
  const seen = new Set(); for (const p of content.places.filter(x => x.type === 'pref')) { const en = geo.describe(p, 'all'), ja = geo.describeJa(p, 'all'); assert.ok(!seen.has(en) && !seen.has(ja), `${p.en}: ${en}`); seen.add(en).add(ja); assert.ok(!en.includes(p.en), p.en); }
  const at = w => geo.describe(content.places.find(p => p.word === w), 'north'); assert.match(at('宮城県'), /Eastern/); assert.match(at('青森県'), /north end of Honshu/); assert.match(at('秋田県'), /Sea of Japan/);
});
test('after a wrong answer, the fact names the place it is about', () => { for (const p of content.places.filter(x => !x.quiet)) assert.ok(!/^It\b/.test(geo.about(p)), geo.about(p)); });
