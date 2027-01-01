// Gives the Rust course and Node's the same folders, whole and damaged, and expects the same bytes or the same complaint.
// node --test rust/test/course.test.js   CASES=5000 SEED=7 tries more random damage. PARTS=3 PART=0 does a third of the kinds of damage, to share them out.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { CONTENT, loadContent } from '../../server/content.js';
import { compare, problems, readMoves, readRelease } from '../../server/course.js';
import { FILE, courseData } from '../tools/course-data.mjs';

const rust = join(dirname(fileURLToPath(import.meta.url)), '..'), tmp = mkdtempSync(join(tmpdir(), 'kakueki-course-')), none = join(tmp, 'none'), exe = join(rust, 'target/debug/examples', 'course' + (process.platform === 'win32' ? '.exe' : ''));
after(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
execFileSync('cargo', ['build', '--quiet', '--locked', '-p', 'kakueki-course', '--example', 'course'], { cwd: rust, stdio: 'inherit' });
const run = (args, data = none) => execFileSync(exe, args, { env: { ...process.env, DATA_DIR: data }, maxBuffer: 1 << 28 }).toString();

// What the lesson editor sees: the mistakes, and what would be lost.
function node(dir, data = none) {
  try { const moves = readMoves(dir), c = loadContent(data, dir), { added, lost } = compare(c, readRelease(dir).lock, moves); return { errors: problems(c, moves), lost: lost.map(l => l.id), guess: lost.map(l => l.guess || ''), added, etag: c.etag }; }
  catch (e) { return { errors: [e.message.toWellFormed()], lost: [], guess: [], added: [], etag: null }; }
}
const files = (dir, at = '') => readdirSync(join(dir, at)).flatMap(f => (statSync(join(dir, at, f)).isDirectory() ? files(dir, at + f + '/') : [at + f]));
// A copy that shares the files with the first one. A file is always replaced, never written into.
function copy(from, to) { mkdirSync(join(to, 'exams'), { recursive: true }); for (const f of files(from)) try { linkSync(join(from, f), join(to, f)); } catch { cpSync(join(from, f), join(to, f)); } return to; }
const put = (dir, f, t) => { rmSync(join(dir, f), { recursive: true, force: true }); writeFileSync(join(dir, f), t); };
const edit = (f, change) => dir => put(dir, f, change(readFileSync(join(dir, f), 'utf8')));
const add = (f, line) => edit(f, t => t + (t.endsWith('\n') ? '' : '\n') + line + '\n');

// The first few entries of every file, so a course loads in a moment.
const small = join(tmp, 'small'); mkdirSync(join(small, 'exams'), { recursive: true });
for (const f of files(CONTENT)) {
  let t = readFileSync(join(CONTENT, f), 'utf8'); const l = t.split('\n');
  if (/^(talks|radio|news-n|briefs|journeys|examples)/.test(f) && f !== 'news-words.txt') { const heads = l.flatMap((x, i) => (x.startsWith('@ ') || x.startsWith('@') ? [i] : [])); t = l.slice(0, heads[f.startsWith('examples') ? 12 : 1] ?? l.length).join('\n') + '\n'; if (f.startsWith('journeys')) t = t.replace(/^(@ (?:[^|\n]*\|){7}).*$/m, '$1'); }
  else if (/^(vocab|kanji|grammar|.*-words)/.test(f)) t = l.slice(0, 40).join('\n') + '\n';
  else if (f === 'course.lock.txt') t = l.filter((_, i) => i % 40 === 0).join('\n') + '\n';
  else if (f.startsWith('exams/')) { const j = JSON.parse(t); t = JSON.stringify({ ...j, questions: j.questions.slice(0, 3) }, null, 2); }
  writeFileSync(join(small, f), t);
}
let made = 0; const PART = +(process.env.PART || 0), PARTS = +(process.env.PARTS || 1), counts = { same: 0, refused: 0 }, said = new Set();
// Each case is a name and a way to damage a folder. Rust gets them in batches, because starting a program is slow.
function same(cases, from = small, data = none) {
  const wrong = [];
  for (let i = 0; i < cases.length; i += 40) {
    const batch = cases.slice(i, i + 40).map(([name, damage]) => { const dir = copy(from, join(tmp, 'c' + made++)); damage(dir); return { name, dir, want: node(dir, data) }; });
    const got = run(batch.map(b => b.dir), data).trim().split('\n').map(l => JSON.parse(l)); assert.equal(got.length, batch.length);
    batch.forEach(({ name, dir, want }, n) => { const { ms, ...mine } = got[n]; try { assert.deepEqual(mine, want, name); } catch { wrong.push(`${name}\n  Rust ${JSON.stringify(mine).slice(0, 600)}\n  Node ${JSON.stringify(want).slice(0, 600)}`); } counts[want.errors.length ? 'refused' : 'same']++; for (const e of want.errors) said.add(e.replace(/^\S+,? line \d+/, '').replace(/".*"|'.*'|\d+/gs, '…')); rmSync(dir, { recursive: true, force: true }); });
  }
  assert.ok(!wrong.length, `${wrong.length} of ${cases.length} differ:\n${wrong.slice(0, 12).join('\n')}`);
}

test('the lists from the client are up to date', () => assert.ok(courseData() === readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n'), 'Run: node rust/tools/course-data.mjs'));
test('the whole course and the server\'s rules are the same, byte for byte', () => {
  const [a, b] = [join(tmp, 'node'), join(tmp, 'rust')]; execFileSync(process.execPath, [join(rust, 'tools/course.mjs'), a]); run(['--write', CONTENT, b]);
  assert.ok(gunzipSync(readFileSync(join(a, 'course.json.gz'))).equals(readFileSync(join(b, 'course.json')))); assert.ok(readFileSync(join(a, 'rules.json')).equals(readFileSync(join(b, 'rules.json'))));
});
test('the whole course with Windows line endings, an edit and a file gone', () => same([
  ['as it is', () => {}], ['Windows line endings', dir => { for (const f of files(dir)) put(dir, f, readFileSync(join(dir, f), 'utf8').replace(/\n/g, '\r\n')); }], ['no lock', dir => rmSync(join(dir, 'course.lock.txt'))],
  ['a word gone', edit('vocab-n5.txt', t => t.split('\n').filter((_, i) => i !== 5).join('\n'))], ['a new word', add('vocab-n5-2.txt', 'テスト語|てすとご|n|made-up test word')], ['a talk file gone', dir => rmSync(join(dir, 'talks-n3.txt'))],
], CONTENT));

const word = '# A|い|i\n', who = 'talk-people.txt', talk = '@ t-x | N5/A | はい | Yes | Say yes | cafe\nミケ> はい | Yes\n', ask = '? はい | いいえ | はい | うん\n', paper = '@ n-x | N5 | Food | A | はい | Yes | cafe | ', story = '@ j-x | story | あ | あ | A | 5 | here |';
const named = [
  ['nothing wrong', () => {}],
  ...files(small).flatMap(f => [
    [`${f} missing`, dir => rmSync(join(dir, f))], [`${f} empty`, dir => put(dir, f, '')], [`${f} all spaces`, dir => put(dir, f, ' \n\t\n\u3000\n')], [`${f} with a byte-order mark`, edit(f, t => '\uFEFF' + t)], [`${f} with Windows line endings`, edit(f, t => t.replace(/\n/g, '\r\n'))],
    [`${f} cut short`, dir => { const b = readFileSync(join(dir, f)); put(dir, f, b.subarray(0, b.length * .6 | 0)); }], [`${f} twice over`, edit(f, t => t + '\n' + t)], [`${f} without readings`, edit(f, t => t.replace(/\[[^\]]*\]/g, ''))],
  ]),
  ['a folder in place of a file', dir => { rmSync(join(dir, 'vocab-n5.txt')); mkdirSync(join(dir, 'vocab-n5.txt')); }], ['no tests', dir => rmSync(join(dir, 'exams'), { recursive: true })], ['nothing at all', dir => rmSync(dir, { recursive: true })], ['an empty folder', dir => { rmSync(dir, { recursive: true }); mkdirSync(dir); }],
  ...['a', 'a -> b', 'a -> b -> c', ' -> b', 'a -> ', 'a -> b\na -> c', 'a -> b\nb -> a', 'a -> a', 'a -> b\nb -> c\nc -> -', 'k:一 -> k:二', 'a  ->  k:一', 'a -> b\na  -> c', '- -> k:一', '// a\n\n a -> - ', 'x->y', '10 -> -\n9 -> -'].map(m => ['moves: ' + m, dir => put(dir, 'moves.txt', m)]),
  ...['食べる', '食べる|たべる', '食べる|たべる|v1', '|||', '||n|x', '食べる|たべる|v1|eat|more', '#', '#|', '# A', '# 2|二|ni', ' 食べる | たべる | v1 | eat ', '学校|がっこう|n|school\n学校|がっこう|n|school', '𠮷|よし|n|lucky', 'a"b\\c|\u0001|n|\u2028', '#x\n# y'].map(l => ['word: ' + l, add('vocab-n5-2.txt', l)]),
  ['a word before its stop', dir => put(dir, 'vocab-n5.txt', '食べる|たべる|v1|eat\n')], ['a word nobody finished, in a talk', dir => { put(dir, 'vocab-n5.txt', word + '走る\n'); put(dir, 'talks-n5.txt', talk.replace('はい | Yes\n', '走る して | Yes\n').replace('走る', '走[はし]った') + ask); }],
  ...['一|イチ|ひと|one|1', '〇|||zero|1', '〇|レイ||zero|', '〇|レイ||zero|x', '〇|レイ||zero|0x10', '〇|レイ||zero|1e3', '〇|レイ||zero|-1', '〇|レイ||zero|2.50', '〇|レイ||zero|1e21', '〇|レイ||zero|0.0000001', '〇|レイ||zero|Infinity', '〇', '|ア||x|1', '# N9\n〇|レイ||zero|1', '〇|レイ,ア||zero| 3 '].map(l => ['kanji: ' + l, add('kanji-4.txt', l)]),
  ...['# N1\n@ 〜x|y', '@ 〜x|y\n- {a}b|c|d,e,f', '@ 〜x|y\nbody\n- ab|c|d,e,f', '@ 〜x|y\nbody\n- {}ab|c|d,e,f', '@ 〜x|y\nbody\n- {{}ab|c|d,e,f', '@ 〜x|y\nbody\n- {a}|c|d,e', '@ 〜x|y\nbody\n- {a}|c', '@ 〜x|y\nbody\n- {a}||d,e,f', '@ 〜x\nbody\n- {a}|c|d,e,f', '@ |y\nmore\nand more', '#N1'].map(l => ['grammar: ' + l, add('grammar-4.txt', l)]),
  ['grammar with no header', dir => put(dir, 'grammar.txt', 'text\n')], ['an example with no header', dir => put(dir, 'grammar.txt', '- {a}|b|c,d,e\n')], ['grammar with no level', dir => put(dir, 'grammar.txt', '@ x|y\nz\n- {a}|b|c,d,e\n')], ['kanji with no level', dir => put(dir, 'kanji.txt', '〇|レイ||zero|1\n')], ['a level with no stops', dir => { for (const f of readdirSync(dir)) if (f.startsWith('vocab-n1')) put(dir, f, ''); }],
  ...['@ 食べる', '@ 食べる|たべる|x', '@ |x', '@ a|b\n@ c|d', '@ a|b', '@ a|b\n! n\n! m', '@ a|b\n! ', '@ a|b\n- x', '@ a|b\n- x|y', '@ a|b\n- {x}{y}|y', '@ a|b\n- {}|y', '@ a|b\n- }x{|y', '@ a|b\n- {食}べる|y', '@ a|b\n- {食[た]べる}漢字|y', '@ a|b\n- {食[]べる}|y', '@ a|b\n- {食々[た]べる}|y', '@ a|b\n- {{x}}|y', '@ a|b\n- {x}|y\n@ a|b', '@ a|b\nz', '@ a:b|c\n@ d|e', '- x|y'].map(l => ['example: ' + l, add('examples-n5.txt', l)]),
  ['examples in two files', dir => { put(dir, 'examples-n1-2.txt', '@ a|b\n! x\n'); put(dir, 'examples-n2-9.txt', '\n@ a|b\n! y\n'); }], ['examples before a word', dir => put(dir, 'examples-n1-2.txt', '- {x}|y')],
  ...['x', '# a|b', '# a|b|c|d', '# a|b|c', '駅|えき|駅|station||', '|||||'].map(l => ['phrase: ' + l, add('tokyo.txt', l)]), ['a phrase before its group', dir => put(dir, 'ekimae.txt', '駅|えき|駅|station||\n')],
  ...[story, story + '\n: a', story + '\n: a\n-> b', story + '\n: a\n: b\n-> a', story + '\n: a\n? q\n* x|y|a|good|n', story + '\n: a\n? q\n* x|y|zz|ok', story + '\n: a\n? q', story + '\n: a\n? q\n* x', story + '\n: a\n* x|y', story + '\n: a\nx> y|z', story + '\n: a\nx>y|z', story + '\n: a\nx|> y|z', story + '\n: a\nx> y\u2028|z', story + '\n: a\n> ', story + '\n: 2\n-> 1\n: 1\n-> 2\n: 01\n: 2', story + '\n: constructor\n-> toString', story + ' nobody\n: a', story + ' j-x\n: a', '@ j-x', '@ j-x|a|b|c|d|x', story + '\n->', '-> a', '? q', story + '\n-> a', story + '\n: a\n' + story + '\n-> a\n: b', '@ |', 'zzz'].map(l => ['story: ' + l, add('journeys-4.txt', l)]),
  ['a story step with no story', dir => put(dir, 'journeys-0.txt', '-> a')], ['a story scene with no story', dir => put(dir, 'journeys-0.txt', ': a')], ['speech with no story', dir => put(dir, 'journeys-0.txt', 'a> b|c')],
  ...['x', 'x|y', 'x|y|z|w', 'x|y|-0|w', 'x|y|1_0|w', 'x|y|.5|w', 'x|y|5.|w', 'x|y|+5|w', 'x|y|0b11|w', 'x|y|123456789012345678901234|w'].map(l => ['melody: ' + l, add('pitch.txt', l)]),
  ...['ハナ | Hana | B', 'ハナ | Hana | Z | mike', 'ハナ | Hana | B | dog', 'ハナ | | B | mike', ' | Hana | B | mike', 'ハナ | Hana | constructor | mike', 'ミケ | Mike | B | mike', 'constructor | C | B | mike', '7 | Seven | B | mike', 'ハナ | Hana | B | mike | x'].map(l => ['person: ' + l, add(who, l)]),
  ...['a', 'a |', '| b', 'a | b | c', 'a | b\na | c', '12 | twelve\n3 | three', 'constructor | x', '__proto__ | x'].flatMap(l => ['talk-words.txt', 'news-words.txt', 'brief-words.txt'].map(f => [`${f}: ${l}`, add(f, l)])),
  ...[talk, talk + ask, ask, '@ t-x', talk.replace('| cafe', '|'), talk.replace('N5/A', 'N6/A') + ask, talk.replace('N5/A', 'N5') + ask, talk.replace('はい | Yes | Say', 'Yes | Yes | Say') + ask, talk + ask + talk + ask, talk + ask + '& 店員 | Clerk', talk + ask + '& 誰か | X', talk + ask + '& 店員', talk + ask + '& constructor | X', talk + ask + '= a | はい | Yes', talk + ask + '= a | はい', talk + ask + '= a | yes | Yes', talk + ask + '~ note\n~ again\n& 店員 | B\n~',
    talk + '- だめ | No | why\n+ うん\n! はい | tip\n+ ええ\n' + ask, talk + '- だめ | No\n' + ask, talk + '- no | No | why\n' + ask, talk + '! はい\n' + ask, talk + '+\n' + ask, talk + ask + 'ミケ> うん | Yes\n- 食べる | a | b', talk + '? a | b | c\n', talk + '? a | b | b | c\n', talk + '? a | b | c | c\n', talk + '? 何 | b | c | d\n', talk + '? a | b | | c\n', talk + '?\n', talk + 'x\n', talk + '誰か> はい | Yes\n', talk + 'ミケ> はい\n', talk + 'ミケ> はい | a | b\n', talk + 'ミケ> 食べる | a\n', talk + 'ミケ> 食[た]べる ] | a\n', talk + 'ミケ> 𠮷[よし] | a\n', talk + 'ミケ> 食べる=:eat it はい | a\n' + ask, talk + 'ミケ> 食=:eat はい漢 | a\n', talk + 'ミケ> 食[た]べる=:to eat | a\n' + ask, talk + 'ミケ> = a=b=c x=: =: はい 食[た]べ=食べ漢 | a\n' + ask, talk + 'ミケ>> はい | a\n' + ask, talk + 'ミケ|> はい | a\n', talk + 'ミケ> は\rい | a\n', '@ t-x | N5/A | はい | Yes | Say yes | cafe\n' + ask, '@ t-x | N5/A | はい | Yes | Say yes | cafe\n店員> はい | Yes\n' + ask,
    talk + 'ミケ> 行[い]った 食[た]べさせられました 書[か]けば 来[き]た 来年[らいねん] して しちゃった よかった 高[たか]くない 勉強[べんきょう]しています 食[た]べよう 飲[の]もう 読[よ]んでいます 大[おお]きすぎる 話[はな]せる れる ました 〜 ー ① Ⓐ constructor abc 走[はし]れ 見[み]ろ 死[し]んだ 泳[およ]いで | a\n' + ask].map(l => ['talk: ' + l, add('talks-n5.txt', l)]),
  ...['@ r-x | N5 | はい | Yes | news\nミケ> はい | Yes\n' + ask, '@ r-x | N5 | はい | Yes | news\nミケ> はい | Yes\n+ うん', '@ r-x | N5 | はい | Yes | news\nミケ> はい | Yes\n= a | はい | b', talk + ask, '@ r-x | N5 | はい | Yes | news\n店員> はい | Yes\n' + ask].map(l => ['radio: ' + l, add('radio.txt', l)]),
  ['the same talk in two files', dir => { add('talks-n5.txt', talk + ask)(dir); add('talks-n4.txt', talk + ask)(dir); }], ['a radio episode with a talk\'s id', dir => { add('talks-n5.txt', talk + ask)(dir); add('radio.txt', '@ t-x | N5 | はい | Yes | news\n店員> はい | Yes\n' + ask)(dir); }],
  ['files in an odd order', dir => { ['-', '_', '.', ' ', 'N5', 'n5a', 'n5-10', 'n5-9', '(1)', '漢', 'あ'].forEach((s, i) => put(dir, `talks-${s}.txt`, (talk + ask).replace('t-x', 't-' + i))); }],
  edited('no body', ''), edited('no question', 'はい | Yes\n'), edited('no topic', 'はい | Yes\n?1 a | b | c | d\n'), edited('one sample', 'はい | Yes\n?1 a | b | c | d\n* はい | a\n+ はい | b\n'),
  ...[['whole', ''], ['a chart', '%% はい | a | kg\n% はい | b | 1\n% はい | c | 2.50\n'], ['a short chart', '%% はい | a\n% はい | b | 1\n'], ['a chart row alone', '% はい | b | 1\n'], ['a chart row below zero', '%% はい | a\n% はい | b | -1\n'], ['a chart row that isn\'t a number', '%% はい | a\n% はい | b | x\n'], ['endless chart row', '%% はい | a\n% はい | b | Infinity\n% はい | b | 1e30\n'], ['headings', '\n# はい | a\nはい | b\n\nはい | c\n# はい\n'], ['question 0', '?0 a | b | c | d\n'], ['question 99', '?99 a | b | c | d\n'], ['question 1e30', `?1${'0'.repeat(30)} a | b | c | d\n`], ['question with no number', '? a | b | c | d\n'], ['question stuck to its number', '?1a | b | c | d\n'], ['two notes', '~ a\n~ b\n'], ['a second topic', '* はい | z\n'], ['three parts', 'はい | a | b\n'], ['no Japanese', 'yes | a\n'], ['a bare kanji', '食べる | a\n']]
    .map(([n, more]) => edited(n, 'はい | Yes\n?1 はい | b | c | d\n* はい | a\n+ はい | b\n+ 食[た]べました | c\n' + more)),
  ...['@ n-x', paper, paper + 'nobody', paper.replace('N5', 'N7') + 'PERSON', paper.replace('Food', 'Fish') + 'PERSON', paper.replace('はい', 'Yes') + 'PERSON', 'はい | a'].map(l => ['paper: ' + l, dir => put(dir, 'news-n0.txt', l.replace('PERSON', readFileSync(join(dir, who), 'utf8').split('\n').find(x => x.includes('|') && !x.startsWith('//')).split('|')[0].trim()))]),
  ...['@', '@ New stop', '@ 取り・引き x 込む', '@ É--İ ΑΣ', '@ New\nはい | a\n@ New', 'はい | a | b', 'はい', 'yes | a', '食べる | a', '@ 2 (x)\n食[た]べて いました | a', '|'].map(l => ['brief: ' + l, add('briefs-n1.txt', l)]), ['a brief before its stop', dir => put(dir, 'briefs-n9.txt', 'はい | a')],
  ...['null', '5', '[]', '{}', '{"versions":null}', '{"versions":5}', '{"versions":[]}', '{"versions":[null]}', '{"versions":[{}]}', '{"versions":[{"version":3,"big":true}]}', '{"versions":[{"version":"2"}]}', '{"versions":[{"version":1.5}]}', '{"versions":[{"version":-1}]}'].map(t => ['course.json: ' + t, dir => put(dir, 'course.json', t)]),
  ...['k:一', 'k:一\tx', 'k:一\t3\tN5/Nowhere', '\t', '\r', 'k:一\t3\nk:一\t4\tx'].map(t => ['lock: ' + t, add('course.lock.txt', t)]), ['an empty lock', dir => put(dir, 'course.lock.txt', '')], ['a lock with everything moved', edit('course.lock.txt', t => t.replace(/\t([^\t\n]+)$/gm, '\tX/$1'))],
  ...['null', '5', '{}', '{"questions":null}', '{"questions":5}', '{"questions":[]}', '{"questions":[null,{}]}', '{"questions":[{"paper":9,"id":"x","2":1,"1":2}]}'].map(t => ['test: ' + t, dir => put(dir, 'exams/n5-2.json', t)]), ['tests out of order', dir => { for (const n of ['10', '9', '007']) put(dir, `exams/N5-${n}.json`, `{"questions":[{"n":${n | 0}}]}`); }],
  ...['', '{', '[1,2', '{"a":1,}', '{"a" 1}', '{a:1}', '[1 2]', '[1,]', '[,1]', 'nul', '[tru]', 'truex', '-', '[-x]', '1.', '1.x', '1e', '1e+', '01', '-01', '"ab', '"a\tb"', '"\\x"', '"\\u12"', '"\\u12', '"\\', '1 2', '\u00a01', '{"2":1,"1":2,"a":1,"01":1,"4294967295":1,"4294967294":1}', 'NaN', 'undefined', 'Infinity', '[object Object]', 'x'.repeat(50), '[1,2,3,4,5,6,7,8,9,10,11,x,13,14,15,16,17,18]', '[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,x]', '{"a":1\n\r\n\r"b":2}', '[1e999,-0,1e21,1e-7,0.00001,123456789012345678901,1.50,-1.5e-9,5e-324]', '{"a":1,"b":2,"a":3}', '"\\ud83d\\ude00\\/\\b\\f\\n\\r\\t\\"\\\\\u007f\u2028"', '{"__proto__":1}', '[]x', '{"a":{"b":[{}]}}', '"é漢😀" x', '[1,"\u3042\u3042\u3042\u3042\u3042\u3042\u3042\u3042\u3042\u3042\u3042\u3042\u3042",?]', '{"a":1,1}', '[1.5.2]', "{'a':1}", '{"a":}', '/* */1', ...[...Array(8)].flatMap((_, n) => [`["${'あ'.repeat(n + 9)}",?]`, `["${'あ'.repeat(n + 4)}",?,1,2,3]`]), '[1 2]' + ' '.repeat(20), '{"a":' + '['.repeat(400) + ']'.repeat(400) + '}'].map(t => ['JSON: ' + t, dir => put(dir, 'situations.json', t)]),
];
function edited(name, body) { return ['paper, ' + name, dir => { const by = readFileSync(join(dir, who), 'utf8').split('\n').find(x => x.includes('|') && !x.startsWith('//')).split('|')[0].trim(); put(dir, 'news-n0.txt', paper + by + '\n' + body); }]; }
test(`the same answer for ${named.length} kinds of damage`, t => {
  same(named.filter((_, i) => i % PARTS === PART)); t.diagnostic(`${counts.same} accepted by both, ${counts.refused} refused by both, ${said.size} different messages`);
  if (process.env.SAID) writeFileSync(process.env.SAID, [...said].sort().join('\n')); if (PARTS === 1) assert.ok(counts.same > 100 && counts.refused > 300 && said.size > 90);
});
test('the same with imported word lists', () => {
  const data = join(tmp, 'data'); mkdirSync(data); const k = (level, char) => ({ level, char, strokes: 3, en: 'x', on: ['ア'], kun: [] });
  writeFileSync(join(data, 'imported.json'), JSON.stringify({ vocab: [...Array(50)].map((_, i) => ({ level: i % 2 ? 'N5' : 'N2', word: '語' + (i >> 2), kana: 'ご' + (i >> 2), en: 'word ' + i })), kanji: [k('N3', '鬱'), k('N3', '鬱'), k('N3', '一'), { level: 'N1', char: '麤', en: '', strokes: 0 }], complete: { N5: { vocab: true } } }));
  same([['lists', () => {}], ['lists and a word in both', add('vocab-n5.txt', '語1|ご1|n|one')]], small, data); same([['lists', () => {}]], CONTENT, data);
});

// Random damage. The same seed always makes the same cases.
test('the same answer for random damage', () => {
  let s = +(process.env.SEED || 1); const rnd = n => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; }, pick = l => l[rnd(l.length)];
  const all = files(small), BITS = ['|', ' | ', '[', ']', '{', '}', '@', '@ ', '# ', '- ', '? ', '* ', '= ', '=', '=:', '>', '> ', ': ', '-> ', '// ', '~ ', '+ ', '! ', '& ', '%', '%%', ' ', '\t', '\r', '\n', '\n\n', '\u3000', '\uFEFF', '\u2028', '\0', '食', '𠮷', '😀', 'ました', 'て', 'する', '々', 'ミケ', '"', '\\', ',', '/', '0', '-1', '1e5', '食[た]べる'];
  const small2 = (text, f) => {
    const l = text.split('\n'), at = rnd(l.length), line = l[at], p = line.split('|'), c = rnd(line.length + 1);
    switch (rnd(12)) {
      case 0: l.splice(at, 1); break; case 1: l.splice(rnd(l.length), 0, line); break; case 2: l[at] = l[rnd(l.length)]; break; case 3: p.splice(rnd(p.length), 1); l[at] = p.join('|'); break; case 4: p[rnd(p.length)] = ''; l[at] = p.join('|'); break;
      case 5: case 6: l[at] = line.slice(0, c) + pick(BITS) + line.slice(c); break; case 7: l[at] = line.slice(0, c) + line.slice(c + 1); break; case 8: l[at] = line.replace(/\[[^\]]*\]/, ''); break; case 9: l[at] = pick(BITS) + line; break; case 10: l[at] = pick(readFileSync(join(small, pick(all)), 'utf8').split('\n')); break;
      case 11: return text.slice(0, rnd(text.length + 1));
    }
    return l.join('\n');
  };
  const damage = dir => {
    for (let n = 1 + rnd(3); n > 0; n--) {
      const f = pick(all), k = rnd(40); let b; try { b = readFileSync(join(dir, f)); } catch { continue; }
      if (k === 0) rmSync(join(dir, f)); else if (k === 1) { const to = join(dir, f.replace(/(-\d)?\.(txt|json)$/, `-${rnd(12)}.$2`)); if (to !== join(dir, f)) rmSync(to, { force: true }); renameSync(join(dir, f), to); } else if (k === 2) { b = Buffer.from(b); if (b.length) b[rnd(b.length)] = rnd(256); put(dir, f, b); } else if (k === 3) put(dir, f, b.subarray(0, rnd(b.length + 1)));
      else put(dir, f, small2(b.toString(), f));
    }
  };
  const seed = process.env.SEED || 1, many = +(process.env.CASES || 200); same(Array.from({ length: many }, (_, i) => [`random damage ${i}, seed ${seed}`, damage]));
});
