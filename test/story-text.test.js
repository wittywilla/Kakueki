// The script format behind manga and anime: what it accepts, what it says when something's wrong, and that nothing in a file can do harm.
import test from 'node:test'; import { readFileSync } from 'node:fs'; import assert from 'node:assert/strict';
import { parseStories, parseManga, endingOf, deciderOf } from '../client/story-text.js'; import { parseTokens, hasKanji } from '../client/text.js'; import * as N from '../client/story-names.js'; import { NAMES, propArt } from '../client/manga-art.js';
const EPISODE = `# rainy-day | N5 | 雨[あめ]の 日[ひ] | A Rainy Day
@ kind anime
@ series my-first-local-train 2
@ cast ハル haru B Haru
@ cast くまだ kumada C Kumada
@ word 傘[かさ] | umbrella
@ subtitles on
[station wide time=evening weather=rain] Haru stands on a platform in the rain.
haru L sad
+ umbrella 250 150 60 id=lost
* mark start
! ザー
ハル> 雨[あめ]ですね。 | It's raining.
kumada R happy from=right by=walk
* camera in to=haru zoom=1.4 in=2
ハル> 傘[かさ]が ありません。 | I don't have an umbrella.
?? 何[なに]が ありませんか。 | 傘[かさ] | 切符[きっぷ]
= start | Haru says there's no umbrella. | What's missing?
? どうして？ | 雨[あめ]だから | 夜[よる]だから | 朝[あさ]だから
= start | It's raining.
`;
const bad = (text, line, like) => { const r = parseStories(text).problems; assert.ok(r.some(p => p.line === line && like.test(p.message)), `expected ${like} on line ${line}, got ${JSON.stringify(r)}`); };
const swap = (a, b) => { assert.ok(EPISODE.includes(a), a); return EPISODE.replace(a, b); }, lineOf = s => EPISODE.slice(0, EPISODE.indexOf(s)).split('\n').length;

test('every name a script may use can really be drawn', () => {
  const same = (mine, drawn, what) => assert.deepEqual([...mine].filter(x => !drawn.includes(x)), [], what);
  same(N.FIGURES, NAMES.figures, 'figures'); same(N.PROPS, NAMES.props, 'props'); same(N.HELD, NAMES.props, 'held'); same(N.BACKGROUNDS, NAMES.backgrounds, 'backgrounds');
  same(N.POSES, [...NAMES.poses, ...NAMES.catPoses, 'stand'], 'poses'); same(N.ARMS, [...NAMES.arms, ...NAMES.catArms], 'arms');
  same(N.MOODS, [...NAMES.moods, 'yawn'], 'moods'); same(N.WEAR, NAMES.wear, 'clothes');
  for (const f of NAMES.figures) assert.ok(N.FIGURES.includes(f), `${f} can be drawn, so scripts should be able to use them`);
  for (const f of Object.values(N.WHO)) assert.ok(N.FIGURES.includes(f), f);
});

test('every sound a script may use exists', () => {
  const src = readFileSync(new URL('../client/sound.js', import.meta.url), 'utf8'), keys = name => { const from = src.indexOf(`const ${name} = {`); assert.ok(from >= 0, name); return src.slice(from, src.indexOf('\n};', from)); };
  const FX = keys('FX'), BEDS = keys('BEDS'); for (const n of N.SOUNDS) if (!N.RECORDED.includes(n)) assert.match(FX, new RegExp(`(^|[\\s{,])${n}\\b`), n); for (const n of N.NOISES) if (n !== 'none' && !N.LOOPS.includes(n)) assert.match(BEDS, new RegExp(`(^|[\\s{,])${n}\\b`), n);
});

test('an episode comes out in order, with its questions', () => {
  const { stories: [s], problems } = parseStories(EPISODE); assert.deepEqual(problems, []);
  assert.equal(s.kind, 'anime'); assert.equal(s.series, 'my-first-local-train'); assert.equal(s.number, 2); assert.equal(s.subtitles, 'on'); assert.deepEqual(s.words, { 傘: 'umbrella' });
  const [x] = s.scenes; assert.equal(x.time, 'evening'); assert.equal(x.weather, 'rain'); assert.deepEqual(x.who.map(w => w[0]), ['haru']); assert.equal(x.prop[0][4].id, 'lost');
  assert.deepEqual(x.steps.map(t => t.t), ['mark', 'sfx', 'say', 'fig', 'camera', 'say', 'ask']); assert.equal(x.steps[2].figure, 'haru');
  assert.equal(s.asks.length, 2); assert.equal(s.asks[0].now, 1); assert.equal(s.asks[1].o[s.asks[1].right], '雨[あめ]だから'); assert.equal(s.asks[1].mark, 'start');
});

test('a series has a studio and a place for its song', () => {
  const r = parseStories('## night-train | N3 | 夜[よる]の 電車[でんしゃ] | The Night Train\n@ studio スタジオ | Studio\n@ theme night-train\n@ about A story.'); assert.deepEqual(r.problems, []);
  assert.equal(r.series[0].theme, 'night-train'); assert.equal(r.series[0].studio.en, 'Studio'); assert.equal(r.stories.length, 0);
});
test('a series says how it\'s watched, and what comes before it', () => {
  const two = (a, b = '') => `## day-train | N5 | 電車[でんしゃ] | The Day Train\n${a}\n## night-train | N5 | 電車[でんしゃ] | The Night Train\n${b}`, r = parseStories(two('@ after night-train', '@ watch any order')); assert.deepEqual(r.problems, []); assert.equal(r.series[0].after, 'night-train', 'it can be further down'); assert.equal(r.series[0].watch, undefined); assert.equal(r.series[1].watch, 'any order');
  bad(two('@ watch backwards'), 2, /in order" or "any order/); bad(two('@ watch'), 2, /any order/); bad(two('@ after night-trian'), 2, /no series called "night-trian".*night-train/); bad(two('@ after'), 2, /needs the name/); bad(two('@ after day-train'), 2, /after itself/); bad(two('@ after night-train', '@ after day-train'), 2, /each wait for the other/); bad('# one | N5 | 雨[あめ] | Rain\n@ after night-train', 2, /isn't a setting for a story/);
});

test('a choice leads to its own scenes', () => {
  const r = parseStories(`# pick | N5 | 道[みち] | The Road\n@ kind anime\n[street wide] A road.\nharu C happy\nハル> どっち？ | Which way?\n&? Which way?\n& 右[みぎ] | Right | right | You went right.\n[park wide] A park.\nharu C happy\nハル> 公園[こうえん]だ。 | A park.\n& 左[ひだり] | Left | left | You went left.\n[shop wide] A shop.\nharu C happy\nハル> 店[みせ]だ。 | A shop.`);
  assert.deepEqual(r.problems, []); assert.deepEqual(r.stories[0].pick.options.map(o => [o.end, o.scenes.length]), [['right', 1], ['left', 1]]); assert.equal(r.stories[0].scenes.length, 1);
});

const TALK = `# tickets | N5 | 切符[きっぷ] | Tickets
@ kind anime
[gate wide] A ticket robot.
ponkotsu L happy
haru R plain
?> ポンコツ3号 | どこへ 行[い]きますか。 | Where are you going? | ハル
- right | 公園[こうえん]です。 | The park.
- near | 公園[こうえん]。 はい。 | Park. Yes. | 公園[こうえん]ですね？ | The park, right?
- wrong | 海[うみ]です。 | The sea. | はい、 海[うみ]。 | Right, the sea.
ハル> ありがとう。 | Thanks.
&= good | 公園[こうえん] | At the park | You made it.
[park wide] The park.
haru C happy
&= oops | 海[うみ] | At the sea | Not the park.
[beach wide] The sea.
haru C shock
? どこ？ | 公園[こうえん] | 海[うみ]
`;
test('answers can be right, nearly right or wrong, and lead to two endings', () => {
  const { stories: [s], problems } = parseStories(TALK); assert.deepEqual(problems, []); const t = s.scenes[0].steps.find(x => x.t === 'talk'); assert.equal(t.figure, 'ponkotsu'); assert.equal(t.asFigure, 'haru'); assert.deepEqual(t.options.map(o => o.kind), ['right', 'near', 'wrong']); assert.equal(t.options[2].back.en, 'Right, the sea.');
  assert.deepEqual(s.endings.map(e => [e.end, e.scenes.length]), [['good', 1], ['oops', 1]]); assert.equal(s.asks.length, 1);
  const wrong = (a, b, n, like) => { assert.ok(TALK.includes(a)); bad(TALK.replace(a, b), n, like); };
  wrong('- right', '- rigt', 7, /Did you mean "right"/); wrong('- right', '- wrong', 7, /needs a reply/); wrong(' | はい、 海[うみ]。 | Right, the sea.', '', 9, /What does ポンコツ3号 say/); wrong('- near', 'ハル> はい。 | Yes.\n- near', 9, /straight under a question/);
  wrong('&= oops | 海[うみ] | At the sea | Not the park.\n', '', 1, /needs both endings/); assert.ok(parseStories(TALK.slice(0, TALK.indexOf('&='))).problems.some(p => /needs endings/.test(p.message)));
});

test('an oops ending can name the one question that leads to it', () => {
  const ask = (q, wrong = 'wrong') => `?> ポンコツ3号 | どこへ？ | Where to (${q})? | ハル\n- right | 公園[こうえん]へ。 | To the park.\n- ${wrong} | 海[うみ]へ。 | To the sea. | はい、 海[うみ]。 | Right, the sea.\n`;
  const make = (oops, second, more = '') => TALK.slice(0, TALK.indexOf('?>')) + ask(1) + ask(2, second) + `&= good | 公園[こうえん] | The park | Yes.\n[park wide] The park.\nharu L happy\n&= ${oops} | 海[うみ] | The sea | No.\n[beach wide${more}] The sea.\nharu L happy\n` + TALK.slice(TALK.indexOf('\n? ') + 1);
  const load = (...a) => { const r = parseStories(make(...a)); assert.deepEqual(r.problems, []); return [r.stories[0], r.warnings]; };
  // Named: only that question counts, and the way back leads to it.
  for (const n of [1, 2]) { const [m, warnings] = load('oops for=' + n), other = 3 - n; assert.deepEqual(warnings, []); assert.equal(m.endings[1].for, n); assert.equal(endingOf(m, { [n]: false, [other]: true }), 'oops'); assert.equal(endingOf(m, { [n]: true, [other]: false }), 'good'); for (const a of [{}, { 1: false }, { 2: false }]) assert.equal(deciderOf(m, a), n); }
  // Not named: any wrong answer counts, as before, and the checker warns, unless the scenes say whose they are or only one question can go wrong.
  const [m, warnings] = load('oops'); assert.equal(warnings.length, 1); assert.match(warnings[0].message, /for=2/); assert.equal(make('oops').split('\n')[warnings[0].line - 1].slice(0, 7), '&= oops'); assert.equal(endingOf(m, { 1: false, 2: true }), 'oops'); assert.equal(endingOf(m, { 1: true, 2: true }), 'good'); assert.equal(deciderOf(m, { 1: true, 2: false }), 2); assert.equal(deciderOf(m, { 1: true, 2: true }), 1);
  assert.deepEqual(load('oops', 'wrong', ' missed=1')[1], []); const [near, none] = load('oops', 'near'); assert.deepEqual(none, []); assert.equal(deciderOf(near, {}), 1);
  for (const [oops, like, second] of [['oops for=3', /between 1 and 2/], ['oops for=2', /no answer marked wrong/, 'near'], ['oops fro=2', /can't go here/]]) assert.ok(parseStories(make(oops, second)).problems.some(p => like.test(p.message)), oops);
  assert.ok(parseStories(make('oops').replace('&= good', '&= good for=1')).problems.some(p => /Only the oops ending/.test(p.message)));
});

test('mistakes are explained, with the line they are on', () => {
  bad(swap('haru L sad', 'haruu L sad'), lineOf('haru L sad'), /Did you mean "haru"/);
  bad(swap('[station wide', '[staton wide'), lineOf('[station'), /Did you mean "station"/);
  bad(swap('ハル> 雨[あめ]ですね', 'ハル> 雨ですね'), lineOf('ハル> 雨'), /雨 needs its reading/);
  bad(swap('雨[あめ]ですね', '雨[rain]ですね'), lineOf('ハル> 雨'), /should be in kana/);
  bad(swap('ですね。 | It\'s raining.', 'ですね。'), lineOf('ハル> 雨'), /The English is missing/);
  bad(swap('zoom=1.4', 'zoom=90'), lineOf('* camera'), /between 1 and 4/);
  bad(swap('= start | It\'s', '= nowhere | It\'s'), lineOf('? どうして'), /no "\* mark nowhere"/);
  bad(swap('kumada R happy from=right by=walk', 'mimi offR'), lineOf('kumada R'), /isn't in this scene yet/);
  bad('ハル> はい。 | Yes.', 1, /after a title/); bad('# a | N6 | あ | A', 1, /N6/); bad(EPISODE + EPISODE, EPISODE.split('\n').length, /two stories called/);
  // One mistake doesn't hide the next.
  assert.equal(parseStories(swap('haru L sad', 'haru L sadd').replace('! ザー', '! ザーーーーーーーーーーーーーーーー')).problems.length >= 2, true);
});

test('a file from a stranger can only ever be data', () => {
  for (const evil of ['<script>alert(1)</script>', '"><img src=x onerror=alert(1)>', "');drop--", '__proto__', 'constructor', '../../etc/passwd', 'url(http://x)']) {
    for (const [a, b] of [['haru L sad', `${evil} L sad`], ['haru L sad', `haru L sad hold=${evil}`], ['haru L sad', `haru L sad pose=${evil}`], ['haru L sad', `haru L sad ${evil}=1`], ['+ umbrella', `+ ${evil}`], ['[station', `[${evil}`], ['id=lost', `id=${evil}`], ['to=haru', `to=${evil}`], ['# rainy-day', `# ${evil}`], ['my-first-local-train 2', `${evil} 2`], ['* mark start', `* ${evil}`], ['ハル haru B', `ハル ${evil} B`]]) assert.ok(parseStories(swap(a, b)).problems.length, `${b} should be refused`);
  }
  for (const n of ['NaN', 'Infinity', '1e9', '99999999', '0x10', '--1']) assert.ok(parseStories(swap('+ umbrella 250', `+ umbrella ${n}`)).problems.length, n);
  parseStories(swap('@ cast ハル haru B Haru', '@ cast __proto__ haru B Haru\n@ word __proto__ | x')); assert.equal({}.figure, undefined); assert.equal(Object.prototype.haru, undefined);
  for (const v of [null, undefined, 5, {}, [], Buffer.from('x')]) assert.equal(parseStories(v).problems.length, 1);
  bad(swap('ハル> 雨', 'ハル> \u202E雨'), lineOf('ハル> 雨'), /invisible/);
});

test('big and broken files are turned away quickly', () => {
  const quick = (what, text) => { const t = performance.now(), r = parseStories(text); assert.ok(r.problems.length, what); assert.ok(r.problems.length <= N.MAX.problems); assert.ok(performance.now() - t < 2000, `${what} took too long`); };
  quick('too long', 'x'.repeat(N.MAX.file + 1)); quick('long lines', ('ハル> ' + '駅['.repeat(300) + '\n').repeat(400)); quick('equals', ('a=:'.repeat(200) + '\n').repeat(400));
  quick('names', EPISODE + 'harx '.repeat(130).concat('\n').repeat(400)); quick('titles', Array.from({ length: 2000 }, (_, i) => `# a${i} | N5 | あ | A`).join('\n'));
  quick('scenes', EPISODE + '[room wide] x\n'.repeat(N.MAX.scenes + 5)); quick('steps', swap('* mark start', '* wait 1\n'.repeat(N.MAX.steps + 5) + '* mark start'));
});

test('line endings and comments make no difference', () => {
  const plain = parseStories(EPISODE).stories; assert.deepEqual(parseStories(EPISODE.replace(/\n/g, '\r\n')).stories, plain); assert.deepEqual(parseStories(EPISODE.replace(/\n/g, '\n// a note to myself\n')).stories, plain);
});

test('a clock can be told the time, and a wrong time is explained', () => {
  const scene = more => `# a | N5 | 時計[とけい] | A clock\n[room wide] x\n+ ${more}\nbox> 夜[よる]|Night\n? いつ です か 。 | 夜[よる] 。 | 朝[あさ] 。 | 昼[ひる] 。\n`, face = n => propArt(n);
  for (const t of ['clock', 'clock@3:00', 'clock@9:40', 'clock@23:55']) { assert.deepEqual(parseManga(scene(`${t} 170 50 45 back`))[0].panels[0].prop, [[t, 170, 50, 45, { back: 1 }]]); assert.ok(face(t)); }
  assert.notEqual(face('clock@3:00'), face('clock@9:40')); assert.equal(face('clock@10:10'), face('clock')); assert.equal(face('clock@15:00'), face('clock@3:00')); assert.equal(face('clock@25:00'), undefined);
  for (const t of ['clock@25:00', 'clock@3:60', 'clock@', 'clock@now', 'cup@3:00']) assert.throws(() => parseManga(scene(`${t} 170 50`)), /Line 3/);
});

test('our own manga stop the app if one has a mistake', () => assert.throws(() => parseManga('# a | N5 | あ | A\n[room wide] x\nharu Q happy'), /Line 3/));

test('the example in the guide works', () => {
  const doc = readFileSync(new URL('../docs/STORIES.md', import.meta.url), 'utf8'), r = parseStories(/```\n([\s\S]*?)```/.exec(doc)[1]); assert.deepEqual(r.problems, []); assert.equal(r.stories[0].endings.length, 2); assert.equal(r.stories[0].asks.length, 1);
});
test('〇 takes a reading, as in 二〇三, and needs one', () => {
  const [t] = parseTokens('二〇三[にまるさん]'); assert.deepEqual([t.segs, t.surface, t.kana, t.punct], [[{ t: '二〇三', r: 'にまるさん' }], '二〇三', 'にまるさん', false]);
  assert.equal(hasKanji('〇'), true); assert.equal(hasKanji('○'), false);
  assert.deepEqual(parseStories(swap('ハル> 雨[あめ]ですね', 'ハル> 二〇三[にまるさん]ですね')).problems, []);
  bad(swap('ハル> 雨[あめ]ですね', 'ハル> 二〇三ですね'), lineOf('ハル> 雨'), /二〇三 needs its reading/);
});
