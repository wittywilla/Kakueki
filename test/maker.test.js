// The lesson maker: every file can be opened and changed without touching a byte that wasn't meant to change.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { join as at } from 'node:path';
import { Doc, kindOf, words, join, mates, write } from '../client/maker-doc.js'; import { CONTENT, loadContent } from '../server/content.js'; import { parsePeople } from '../server/talks.js'; import { plain } from '../client/text.js'; import { EDITABLE } from '../server/lessons.js';
import { check } from '../client/maker-check.js'; import { STARTS, readShared } from '../client/maker-start.js'; import { align, findWord, joinWord, lexicon, reread, retype, romajiOf, search, splitWord } from '../client/maker-words.js';
const files = readdirSync(CONTENT).filter(f => EDITABLE.test(f)), read = f => readFileSync(at(CONTENT, f), 'utf8');
// What's said at My Station has its own format, and isn't part of any lesson.
const STATION = ['first', 'n1', 'n2', 'n3', 'n4', 'n5', 'new', 'words'].map(x => `station-${x}.txt`);
test('every course file can be opened, except the list of renames that looks after itself, the facts behind the map and My Station', () => assert.deepEqual(readdirSync(CONTENT).filter(f => f.endsWith('.txt') && !EDITABLE.test(f)).sort(), ['course.lock.txt', 'places-pitch.txt', 'places.txt', ...STATION]));
test('every line of every course file is understood, and nothing changes by looking', () => {
  for (const f of files) { const t = read(f), d = new Doc(kindOf(f), t); assert.equal(d.text, t, f); assert.deepEqual(d.odd.map(i => d.lines[i]).slice(0, 3), [], f); assert.ok(d.all.length || f === 'moves.txt', f);
    for (const n of d.all) { const was = d.lines[n.at]; assert.equal(n.bits.map(b => b.join('')).join('') + n.tail, was); for (const k of n.def[2]) { const v = d.get(n, k); if (n.def[4] && k === 'wrong') d.setList(n, k, d.list(n, k)); else if (v) d.set(n, k, v); } assert.equal(d.lines[n.at], was, f); }
    assert.equal(d.text, t, f); }
});
test('changing one thing changes only that', () => {
  for (const f of files) { const t = read(f), old = t.split('\n'), d = new Doc(kindOf(f), t), step = Math.max(1, d.all.length / 60 | 0);
    for (let i = 0; i < d.all.length; i += step) { const n = d.all[i], k = n.def[2].find(k => d.get(n, k)); if (!k) continue; const v = d.get(n, k), was = d.lines[n.at]; d.set(n, k, 'あ'); if (k === 'wrong') continue; assert.equal(d.lines.filter((l, j) => l !== old[j]).length, was === d.lines[n.at] ? 0 : 1, f); d.set(n, k, v); assert.equal(d.text, t, f); } }
});
test('moving something down and up again, or adding and removing it, puts every byte back', () => {
  for (const f of files) { const t = read(f), d = new Doc(kindOf(f), t), step = Math.max(1, d.all.length / 25 | 0);
    for (let i = 0; i < d.all.length; i += step) { const n = d.all[i], line = d.lines[n.at], next = mates(n)[mates(n).indexOf(n) + 1]; if (!next) continue; const to = d.move(n, 1); assert.equal(d.lines[to.at], line, f); assert.equal(d.lines.length, t.split('\n').length); d.move(to, -1); assert.equal(d.text, t, f); const x = d.add(d.all[i].at, line); d.lines.splice(x.at, 1); d.read(); assert.equal(d.text, t, f); } }
});
test('every sentence in the course comes apart into words and back again', () => {
  let n = 0; for (const f of files) { const d = new Doc(kindOf(f), read(f)); for (const x of d.all) for (const k of ['jp', 'title', 'q', 'right']) { const v = x.def[2].includes(k) && d.get(x, k); if (v) { n++; assert.equal(join(words(v)), v); } } } assert.ok(n > 10000);
});
const people = parsePeople(read('talk-people.txt')), content = JSON.parse(loadContent('/nowhere').json), lex = lexicon(content);
test('the checks have nothing to say about the course as it is', () => { for (const f of files) assert.deepEqual(check(new Doc(kindOf(f), read(f)), { people }).filter(x => x.bad).map(x => x.say).slice(0, 4), [], f); });
test('readings: what the course always says is a hint, anything else is a question', () => {
  const at = (s, o) => retype('', s, lex, o); assert.equal(at('私は毎日日本語を勉強します。').src, '私[わたし] は 毎日[まいにち] 日本語[にほんご] を 勉強[べんきょう] します 。'); assert.deepEqual(at('おはよう。').guess, []);
  assert.equal(lex.fit('猫').state, 'hint'); assert.equal(lex.fit('鮪').state, 'none'); assert.equal(align('食べ物', 'たべもの'), '食[た]べ 物[もの]'.replace(' ', '')); assert.equal(align('お母さん', 'おかあさん'), 'お母[かあ]さん'); assert.equal(align('猫', 'ねこ'), '猫[ねこ]'); assert.equal(align('食べる', 'のむ'), null); assert.equal(at('お茶を飲みました。', { dict: true }).src.includes('飲[の]みました=飲む'), true);
});
test('retyping keeps the readings, marks and spacing of what wasn\'t touched', () => {
  const src = '今日[こんにち]  は {猫[ねこ]} が います 。'; assert.equal(retype(src, '今日は猫がいます。', lex).src, src); const a = retype(src, '今日は猫が二匹います。', lex).src; assert.ok(a.startsWith('今日[こんにち]  は {猫[ねこ]} が '), a); assert.ok(a.endsWith('います 。'), a);
  const b = retype(src, '今日は犬がいます。', lex).src; assert.match(b, /\{犬\[いぬ\]\}/); assert.equal(retype(src, '', lex).src, ''); assert.equal(plain(retype(src, '猫がいます。', lex).src), '猫がいます。');
  let n = 0; for (const e of content.items.flatMap(i => i.examples || []).filter((_, i) => i % 40 === 0)) for (const cut of [0, 3, 6]) { const t = plain(e.jp), u = t.slice(0, cut) + '大きい' + t.slice(cut + 1), r = retype(e.jp, u, lex).src; n++; assert.equal(plain(r), u, `${e.jp} → ${r}`); assert.ok((r.match(/\{/g) || []).length <= 1 && (r.match(/\{/g) || []).length === (r.match(/\}/g) || []).length, r); } assert.ok(n > 200);
});
test('one word can be read another way, split, joined and found', () => {
  const s = 'ここ で {食[た]べました} 。'; assert.equal(reread(s, 2, '食[く]べました'), 'ここ で {食[く]べました} 。'); assert.equal(splitWord(s, 2, 2, lex), 'ここ で {食[た]べ ました} 。'); assert.equal(joinWord('猫[ねこ] が 大[だい] 好[す]き 。', 2), '猫[ねこ] が 大[だい]好[す]き 。'); assert.equal(joinWord('{猫[ねこ]} が', 0), '{猫[ねこ]が}');
  assert.deepEqual(findWord('毎朝[まいあさ] パン を 食[た]べます 。', '食べる', 'たべる', 'v1', lex), [3, 3]); assert.deepEqual(findWord('図書館[としょかん] で 勉強[べんきょう] しました 。', '勉強する', 'べんきょうする', 'vs', lex), [2, 3]); assert.equal(findWord('犬[いぬ] です 。', '猫', 'ねこ', 'n', lex), null);
  assert.equal(search(content.items, 'cat')[0].word, '猫'); assert.equal(search(content.items, 'neko')[0].word, '猫'); assert.equal(search(content.items, '猫')[0].word, '猫'); assert.equal(romajiOf('おばあちゃん の 台所[だいどころ]'), 'obaachan no daidokoro');
});
test('nothing someone types can break out of its place', () => {
  const nasty = ['a|b|c', 'x\ny', '== moves', '@ z', '<script>alert(1)</script>', '\u202eabc', '- no', '// gone', '# no', 'a\u0000b', '-> x', '{x}'], base = '== lesson\nid | abc123\n\n== words\n猫|ねこ|n|cat\n\n== grammar\n@ 〜て|x\nbody\n- {猫} です 。|cat|a,b,c\n\n== talk\n@ own-abc123 | N5/A | あ | A | b | home-room\nミケ> はい 。|Yes\n';
  for (const s of nasty) { const d = new Doc('own', base), n = d.all.length; for (let i = 0; i < n; i++) { const x = d.all[i]; if (!x.def || x.type === 'set') continue; for (const k of x.def[2]) { d.set(d.all[i], k, s); } } const back = new Doc('own', d.text); assert.equal(back.all.length, n, s + '\n' + d.text); assert.deepEqual(back.all.map(x => x.type), d.all.map(x => x.type), s); assert.equal(back.odd.length, 0, s + d.text); assert.doesNotMatch(d.text, /<[a-z/!]|[\u0000\u202e]/i); }
});
test('every kind of lesson starts sound, full or empty, and shares as it is', () => {
  assert.deepEqual(STARTS.map(s => s.id), ['words', 'talk', 'grammar', 'story']);
  for (const s of STARTS) for (const k of ['full', 'empty']) { const t = s[k]('abc234'), d = new Doc('own', t); assert.deepEqual(d.odd, [], s.id); assert.equal(d.text, t); const bad = check(d, { people, lex }).filter(x => x.bad); if (k === 'full') { assert.deepEqual(bad.map(x => x.say), [], s.id); assert.equal(readShared(t).text, t); } else assert.ok(bad.length, `an empty ${s.id} says what's left to do`); }
});
test('a lesson from someone else gets its own number when it has to, and everything inside follows', () => {
  for (const s of STARTS) { const t = s.full('abc234'), x = readShared(t, { taken: ['abc234'] }); assert.ok(x.again); assert.match(x.id, /^[a-z0-9]{6}$/); assert.ok(!x.text.includes('abc234'), s.id); assert.equal(x.text.replaceAll(x.id, 'abc234'), t); }
  assert.match(readShared(STARTS[1].full('abc234').replaceAll('abc234', '../../x')).id, /^[a-z0-9]{6}$/); assert.equal(readShared('\ufeff' + STARTS[0].full('abc234').replace(/\n/g, '\r\n')).text, STARTS[0].full('abc234'));
});
test('an explanation that\'s still empty stays in its place', () => {
  const d = new Doc('own', STARTS[2].empty('abc234')), at = () => d.all.find(n => n.type === 'body'); assert.equal(d.get(at(), 'text'), ''); assert.ok(check(d, { people, lex }).some(x => /explanation is empty/.test(x.say))); const was = d.text;
  d.set(at(), 'text', 'Like this.'); assert.match(d.text, /\nLike this\.\n/); d.set(at(), 'text', ''); assert.equal(d.text, was); assert.equal(write('grammar', 'body'), '…');
});
test('small kana stay with the letter before them', () => { assert.equal(romajiOf(retype('', 'カフェ', lex).src), 'kafe'); for (const s of ['ねこかふぇ', 'ぱーてぃーへいく', 'しゃしんをとって']) assert.ok(words(retype('', s, lex).src).every(w => !/^[ぁぃぅぇぉゃゅょー]/.test(w.raw)), s); });
test('files that aren\'t lessons are turned away at once', () => {
  for (const t of ['', '\x89PNG\r\n', '<!doctype html><script>alert(1)</script>', 'hello\n== lesson\n', '\n'.repeat(190000), '# x\n'.repeat(45000), ' '.repeat(199000)]) { const at = Date.now(); assert.throws(() => readShared(t), /isn't a Kakueki lesson/); assert.ok(Date.now() - at < 500, 'quickly'); }
  assert.throws(() => readShared(STARTS[0].full('abc234') + '// x\n'.repeat(50000)), /too big/);
});
