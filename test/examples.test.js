import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadContent, parseExamples, CONTENT } from '../server/content.js';
import { compare, problems, readMoves, readRelease } from '../server/course.js';
import { parseTokens, hasKanji, plain } from '../client/text.js';
import { lint, teaches } from './examples-lint.js';
const content = loadContent('/nonexistent'), words = content.items.filter(i => i.kind === 'vocab');

test('examples are read, and mistakes are reported with their line', () => {
  const e = parseExamples('# Heading\n@ 着く|つく\n- 駅[えき] に {着[つ]いた} 。|I got to the station.\n! Takes に.\n\n@ 駅|えき\n! A note alone is fine.\n').get('v:着く:つく');
  assert.deepEqual(e.examples, [{ jp: '駅[えき] に {着[つ]いた} 。', en: 'I got to the station.' }]); assert.equal(e.note, 'Takes に.');
  const wrong = { '@ 着く': /x line 1: a word should read/, '- {駅[えき]} 。|A station.': /line 1: start with a word/, '@ 駅|えき': /line 1: .*no example and no note/, '@ 駅|えき\n@ 店|みせ\n! Note.': /line 2: 駅\|えき above has no example/,
    '@ 駅|えき\n- {駅[えき]} です 。': /line 2: an example should read/, '@ 駅|えき\n- 駅[えき] です 。|A station.': /line 2: put \{…\}/, '@ 駅|えき\n- {駅[えき]} と {駅[えき]} 。|Two.': /once/,
    '@ 駅|えき\n- {駅} です 。|A station.': /line 2: "駅" has a kanji with no reading/, '@ 駅|えき\n! One.\n! Two.': /line 3: .*two notes/, '@ 駅|えき\n! One.\n@ 駅|えき\n! Two.': /line 3: .*appears twice/, '@ 駅|えき\nhello': /line 2: a line should start with/ };
  for (const [text, why] of Object.entries(wrong)) assert.throws(() => parseExamples(text, 'x'), why, text);
});
test('examples are optional, and an entry for a missing word is ignored', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kk-ex-')); cpSync(CONTENT, dir, { recursive: true }); for (const f of readdirSync(dir)) if (/^examples-/.test(f)) rmSync(join(dir, f));
  const load = () => { const c = loadContent('/nonexistent', dir); assert.deepEqual(problems(c, readMoves(dir)), []); return c; }, bare = load();
  assert.ok(bare.items.every(i => i.kind !== 'vocab' || (!('examples' in i) && !('note' in i)))); assert.deepEqual(bare.items.map(i => i.id), content.items.map(i => i.id)); assert.deepEqual(bare.stations, content.stations);
  writeFileSync(join(dir, 'examples-n5.txt'), '@ 駅|えき\n- {駅[えき]} です 。|This is the station.\n@ ない語|ないご\n! Not in the course.\n');
  const one = load(); assert.deepEqual(one.byId.get('v:駅:えき').examples, [{ jp: '{駅[えき]} です 。', en: 'This is the station.' }]); assert.ok(!('note' in one.byId.get('v:駅:えき'))); assert.ok(!one.byId.has('v:ない語:ないご'));
  writeFileSync(join(dir, 'examples-n5-2.txt'), '@ 駅|えき\n! Again.\n'); assert.throws(load, /examples-n5\.txt line 1|examples-n5-2\.txt line 1/); loadContent('/nonexistent');
});
test('the check knows a word in its other forms', () => {
  const ok = (word, kana, pos, jp) => teaches({ word, kana, pos }, jp);
  assert.ok(ok('食べる', 'たべる', 'v1', '{食[た]べました} 。')); assert.ok(ok('いい', 'いい', 'adj-i', '{よかった} 。')); assert.ok(ok('来る', 'くる', 'vk', '{来[こ]ない} 。')); assert.ok(ok('する', 'する', 'vs', '{して} ください 。')); assert.ok(ok('分', 'ふん', 'ctr', '{十分[じゅっぷん]} 。'));
  assert.ok(!ok('食べる', 'たべる', 'v1', '{飲[の]みました} 。')); assert.ok(!ok('方', 'かた', 'n', 'この {方[ほう]} 。'));
});
test('every example passes the strict check', () => assert.deepEqual(lint(content), []));
test('every kanji in an example has a reading, and no sentence is used twice', () => {
  const seen = new Set();
  for (const w of words) for (const { jp, en } of w.examples || []) {
    for (const t of parseTokens(jp.replace(/[{}]/g, ''))) for (const s of t.segs) assert.ok(s.r || !hasKanji(s.t), `${w.word}: ${jp}`);
    assert.ok(en && teaches(w, jp), `${w.word}: ${jp}`); assert.ok(!seen.has(plain(jp)), `twice: ${plain(jp)}`); seen.add(plain(jp));
  }
});
test('examples leave every id where it was', () => { const { lost, added } = compare(content, readRelease(CONTENT).lock, readMoves(CONTENT)); assert.deepEqual([lost, added.filter(id => !/^([sjv]|p:(EK|VI|LV)|pl):/.test(id))], [[], []]); });
