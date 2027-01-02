// Conversations at stops and Ekimae Radio: the files, the parser, and what the screens ask of a learner.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs'; import { loadContent } from '../server/content.js'; import { parseTalks, parsePeople, parseWords, dictionaryForm } from '../server/talks.js'; import { spokenIds } from '../server/course.js'; import { STATION_SCENES } from '../client/stamp-station.js';
import { CAST } from '../client/cast.js'; import { parseTokens, plain, hasJapanese } from '../client/text.js'; import { FRAMES, frame } from '../client/art.js'; import { voiceKey } from '../server/recordings.js';
globalThis.document ??= { createElement: () => ({}), body: {}, addEventListener() {}, documentElement: { dataset: {} }, querySelector: () => null }; globalThis.addEventListener ??= () => {}; globalThis.Audio ??= class {}; globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.MutationObserver ??= class { observe() {} takeRecords() {} }; globalThis.ResizeObserver ??= class { observe() {} };
const { tiles, fine, keysIn, taskFor } = await import('../client/talks.js');
const c = loadContent('/nonexistent'), { talks, radio, people, words } = c.spoken, all = [...talks, ...radio], LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
const PARTICLES = new Set('は が を に で へ と も の や か ね よ な から まで より です でした ます だ'.split(' ')), jaOnly = s => hasJapanese(s) && !/[a-z]{2}/i.test(s);
const texts = t => [...t.lines.flatMap(l => [l.jp, ...(l.wrong || []).map(w => w.jp), ...(l.or || [])]), ...t.ask.flatMap(a => [a.q, a.right, ...a.wrong]).filter(jaOnly), ...(t.also || []).map(a => a.jp)];

test('there is a conversation for every stop from N5 to N1', () => {
  const stops = new Set(c.stations.map(s => `${s.line}/${s.name}`)), of = l => talks.filter(t => t.level === l).length;
  assert.deepEqual(talks.filter(t => !stops.has(t.stop)).map(t => t.id), []);
  for (const s of c.stations.filter(s => LEVELS.includes(s.line))) assert.equal(talks.filter(t => t.stop === `${s.line}/${s.name}`).length, 1, s.name);
  assert.deepEqual(LEVELS.filter(l => radio.filter(t => t.level === l).length < (l > 'N3' ? 6 : 8)), []);
  assert.equal(new Set(spokenIds(c)).size, all.length + c.spoken.news.length + c.spoken.briefs.length + STATION_SCENES.length); assert.deepEqual(spokenIds({}), []);
});
test('every speaker has a voice, and no two people in one conversation share it', () => {
  const clash = []; for (const t of all) { const v = [...new Set(t.lines.map(l => l.who))].map(w => { assert.ok(CAST[people[w].voice], w); return people[w].voice; }); if (new Set(v).size < v.length) clash.push(t.id); } assert.deepEqual(clash, []);
  for (const t of talks) { assert.ok(FRAMES[t.scene], `${t.id}: ${t.scene}`); for (const w of new Set(t.lines.map(l => l.who))) { const f = people[w].face; assert.match(frame(t.scene, { weather: 'sun', place: {}, npc: ['mike', 'speaker'].includes(f) ? undefined : f }), /^<svg/); } }
});
test('every kanji has its reading, and every word can be tapped', () => {
  const vocab = new Set(c.items.filter(i => i.kind === 'vocab').flatMap(i => [i.word, i.kana])), grammar = new Set(c.items.filter(i => i.kind === 'grammar').flatMap(i => i.title.split('・'))), blank = new Set(), bare = new Set();
  for (const t of all) for (const s of texts(t)) for (const k of parseTokens(s)) { if (k.segs.some(x => !x.r && /[\p{Script=Han}々]/u.test(x.t))) bare.add(`${t.id} ${s}`); if (t.lines.some(l => l.or?.includes(s)) || k.punct || k.gloss || PARTICLES.has(k.surface) || vocab.has(k.lemma) || grammar.has(k.surface) || words[k.surface]) continue; blank.add(`${t.id} ${k.surface}`); }
  assert.deepEqual([...bare], []); assert.deepEqual([...blank], []);
});
test('every answer can be reached, and none is given away twice', () => {
  for (const t of all) { assert.ok(t.ask.length >= (talks.includes(t) ? 1 : 2), t.id); for (const a of t.ask) assert.ok(a.wrong.length >= 2 && !a.wrong.includes(a.right), t.id); assert.ok(t.lines.every(l => plain(l.jp).length <= 400)); }
  for (const t of talks) for (const l of t.lines.filter(l => l.who === 'ミケ')) for (const typing of ['advanced', 'never']) for (const times of [0, 1, 2, 3]) {
    const kind = taskFor(t, l, times, typing); if (typing === 'never') assert.notEqual(kind, 2);
    if (kind === 0) { assert.ok(l.wrong.length >= 2, `${t.id}: ${l.jp}`); assert.ok(!l.wrong.some(w => plain(w.jp) === plain(l.jp))); }
    if (kind === 1) { const w = tiles(l.jp); assert.ok(w.length >= 3 && w.length <= 6, `${t.id}: ${w.map(x => x.t)}`); assert.equal(w.map(x => x.t).join(''), plain(l.jp)); assert.equal(fine(w, [...w]), 'same'); }
  }
  for (const t of talks.filter(t => ['N2', 'N1'].includes(t.level))) for (const l of t.lines) for (const k of l.key || []) assert.ok(keysIn(l, plain(l.jp)).length || (l.key.length > 1), `${t.id}: ${k.jp} isn't in its own model line`);
});
test('phrases may trade places when Japanese allows it', () => {
  const w = tiles('明日[あした] 駅[えき] で 友達[ともだち] に 大[おお]きい かばん を 渡[わた]します 。'), at = order => order.map(i => w[i]);
  assert.deepEqual(w.map(x => x.t), ['明日', '駅で', '友達に', '大きい', 'かばんを', '渡します。']);
  assert.equal(fine(w, at([0, 1, 3, 4, 2, 5])), 'moved'); assert.equal(fine(w, at([0, 1, 2, 4, 3, 5])), false, 'an adjective stays with its noun'); assert.equal(fine(w, at([5, 0, 1, 2, 3, 4])), false, 'the verb stays last');
});
test('programmes are a comfortable length', () => {
  // About 7 beats a second in the natural voice, with a short pause after each line.
  const secs = t => Math.round(t.lines.reduce((a, l) => a + parseTokens(l.jp).filter(k => !k.punct).reduce((n, k) => n + k.kana.replace(/[ゃゅょャュョァィゥェォ]/g, '').length, 0) / 7 + (l.jp.match(/[。、！？…]/g)?.length || 0) * .25 + .35, 0));
  assert.deepEqual(radio.map(t => [t.id, secs(t)]).filter(([, s]) => s < 40 || s > 92), []);
});
let list; const recordingList = async () => (list ||= await (await import('../scripts/voice-lines.js')).voiceLines(c)); // slow to build, so it's built once
test('every anime quiz answer is on the recording list, in the voice of the host', async () => {
  const { ANIME } = await import('../client/anime-list.js'), { parseStories } = await import('../client/story-text.js'), lines = await recordingList(), missing = []; let n = 0;
  for (const a of ANIME) for (const q of parseStories(readFileSync(new URL('../client/anime/' + a.file, import.meta.url), 'utf8')).stories[0].asks) for (const o of q.o) { n++; if (!lines.has(voiceKey(plain(o), 'P'))) missing.push(`${a.id}: ${plain(o)}`); }
  assert.ok(n > 100); assert.deepEqual(missing, []);
});
test('every spoken line is on the recording list, in its own voice', async () => {
  const lines = await recordingList(), missing = [];
  for (const t of all) for (const [who, jp] of [...t.lines.map(l => [l.who, l.jp]), ...(t.also || []).map(a => ['ミケ', a.jp])]) if (!lines.has(voiceKey(plain(jp), people[who].voice))) missing.push(`${t.id} ${who}: ${plain(jp)}`);
  for (const t of all) for (const s of texts(t)) for (const k of parseTokens(s)) if (!k.punct && hasJapanese(k.surface) && words[k.surface] && !lines.has(voiceKey(k.surface, 'n')) && t.lines.some(l => l.jp.includes(s))) missing.push(k.surface);
  assert.deepEqual(missing, []);
});
test('mistakes in the files are named, with the line they are on', () => {
  const P = { ミケ: { voice: 'n' }, 佐藤: { voice: 'B' } }, head = '@ x | N5/First words | はな | T | say it | park-room\n', bad = (text, re, kind) => assert.throws(() => parseTalks(text, { people: P, file: 'f.txt', kind }), re);
  bad('佐藤> はい 。|Yes.', /f\.txt, line 1: .*before the first/); bad('@ x | N5 | a', /6 parts/); bad('@ x | N9/A | はな | T | g | r\n', /no level "N9"/); bad(head + '誰か> はい 。|Yes.', /line 2: 誰か is not in/);
  bad(head + '佐藤> 猫 です 。|A cat.', /every kanji needs its reading/); bad(head + '佐藤> はい 。', /name> Japanese \| English/); bad(head + '佐藤> はい 。|Yes.\n- いいえ 。|No.|Why', /belongs under one of the learner's lines/);
  bad(head + 'ミケ> はい 。|Yes.\n- いいえ 。|No.', /why not/); bad(head + 'ミケ> はい 。|Yes.\n? Q | a | b', /at least two wrong/); bad(head + 'ミケ> はい 。|Yes.\n? Q | a | b | a', /two answers are the same/); bad(head + 'ミケ> はい 。|Yes.', /x needs a question/); bad(head + '佐藤> はい 。|Yes.\n? Q | a | b | c', /no part for the learner/);
  bad(head + 'hello', /isn't in the format/); bad(`${head}ミケ> はい 。|Yes.\n? Q | a | b | c\n${head}`, /x is used twice/); bad('@ x | N5 | はな | T\n', /5 parts/, 'radio');
  assert.throws(() => parsePeople('A | B | z | mike'), /no voice "z"/); assert.throws(() => parsePeople('A | B | n | cow'), /no face "cow"/); assert.throws(() => parseWords('猫'), /word \| meaning/);
  assert.equal(parseTalks(`// note\n${head}佐藤> はい 。|Yes.\nミケ> はい 。|Yes.\n? Q | a | b | c\n`, { people: P })[0].lines.length, 2);
});
test('dictionary forms are worked out from what is written', () => {
  const v = new Map([['食べる', 'たべる', 'v1'], ['書く', 'かく', 'v5'], ['読む', 'よむ', 'v5'], ['高い', 'たかい', 'adj-i'], ['行く', 'いく', 'v5'], ['来る', 'くる', 'vk'], ['帰る', 'かえる', 'v5']].map(([w, kana, pos]) => [w, [{ kana, pos }]]));
  for (const [s, kana, want] of [['食べました', 'たべました', '食べる'], ['食べられない', 'たべられない', '食べる'], ['書いて', 'かいて', '書く'], ['書ける', 'かける', '書く'], ['読んだら', 'よんだら', '読む'], ['高くない', 'たかくない', '高い'], ['行って', 'いって', '行く'], ['来ません', 'きません', '来る'], ['帰ろう', 'かえろう', '帰る'], ['高橋', 'たかはし', null]]) assert.equal(dictionaryForm(s, kana, v), want, s);
});
