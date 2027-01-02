import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { PEOPLE, ANIMALS, KINDS, FURS, ACCENTS, HAIRS, TOPS, LEGS, SKINS, HAIR_COLORS, NEW_WEAR, NEW_HATS, lookOf, isMade, made } from '../client/anime-people.js';
import { CAST, VOICES, CREDITS, SUITS, voicesFor, suits } from '../client/cast.js';
import { draw, figure, headOf, NAMES } from '../client/manga-art.js'; import { cel } from '../client/anime-art.js';
import { at, good } from './people-kit.js';
import { parseStories } from '../client/story-text.js'; import { DOCS, fill } from '../scripts/people-docs.js';
const ALL = { ...PEOPLE, ...ANIMALS }, text = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('there are enough people and animals, and none look alike', () => {
  assert.equal(Object.keys(PEOPLE).length, 40); assert.equal(Object.keys(ANIMALS).length, 12);
  assert.equal(new Set(Object.values(PEOPLE).map(p => p.look)).size, 40); assert.equal(new Set(Object.keys(ANIMALS).map(n => made(n).animal.kind)).size, 11);
  const has = re => Object.values(PEOPLE).filter(p => re.test(p.look)).length;
  for (const re of [/aid=[^;]*wheelchair/, /aid=[^;]*hearing/, /hair=scarf/, /aid=[^;]*(cane|whitecane)/]) assert.ok(has(re) >= 2, String(re)); assert.ok(has(/age=older/) >= 8); assert.ok(has(/skin=[567]/) >= 8);
});
test('the new clothes fit the people who were here before', () => { for (const n of ['haru', 'mei', 'ken', 'boss', 'gran', 'jii']) for (const wear of NEW_WEAR) for (const pose of ['stand', 'walk', 'sit', 'bow']) good(n, 'plain', { wear, pose }); });
test('every part can be drawn', () => {
  for (const h of HAIRS) for (const back of [0, 1]) good(lookOf([`hair=${h}`, 'skin=4', 'looks=either']), 'happy', { back }); for (const c of Object.keys(HAIR_COLORS)) good(lookOf([`hair=bob,${c}`, 'skin=4', 'looks=either']), 'happy', {});
  for (const t of TOPS) for (const l of LEGS) good(lookOf(['hair=short', 'skin=6', 'looks=either', `top=${t},red,white`, `legs=${l},navy`]), 'happy', { pose: 'walk', step: .2 });
  for (const aid of ['hearing,cane', 'hearing,wheelchair', 'whitecane']) good(lookOf(['hair=short', 'skin=6', 'looks=either', `aid=${aid}`]), 'happy', {});
});
test('a whole picture with new people comes out as one drawing', () => { const s = draw({ bg: 'park', cam: 'wide', who: [['sora', 80, 'happy', {}], ['hikaru', 170, 'plain', {}], ['kitsu', 260, 'laugh', {}]] }); assert.doesNotMatch(s, /NaN|undefined/); });

test('a headscarf stays on, and arms and legs stay covered, whatever the clothes', () => {
  // Bare arms and legs are thick lines in the color of the skin.
  const bare = (n, wear) => cel(at(n, 'plain', { wear })).split(`stroke="${SKINS[made(n).skin[0] - 1][0]}"`).length - 1;
  for (const wear of ['gym', 'summer']) { for (const n of ['aisha', 'nur']) assert.equal(bare(n, wear), 0, `${n} ${wear}`); assert.ok(bare('botan', wear) >= 4, `botan ${wear}`); } for (const wear of NAMES.wear) for (const n of ['aisha', 'nur']) assert.equal(bare(n, wear), 0, `${n} ${wear}`);
});
test('somebody in a wheelchair stays in it to walk, run and sit, and is out of it on the floor', () => { const chair = p => at('tsubasa', 'plain', { pose: p }).q.pose === 'chair'; for (const p of ['stand', 'walk', 'run', 'sit', 'bow', 'jump']) assert.ok(chair(p), p); for (const p of ['floor', 'seiza', 'lie', 'bed']) assert.ok(!chair(p), p); assert.equal(at('sora', 'plain', { pose: 'walk' }).q.pose, 'walk'); });

test('animals can be built in every kind, color and age, with one part in another color', () => {
  for (const k of Object.keys(KINDS)) { for (const c of Object.keys(FURS)) for (const back of [0, 1]) good(lookOf([`animal=${k},${c}`, 'looks=either']), 'happy', { back }); for (const a of ACCENTS) for (const back of [0, 1]) good(lookOf([`animal=${k},gray`, 'looks=either', `accent=${a},red`]), 'plain', { back }); }
  const size = age => made(lookOf(['animal=rabbit,white', 'looks=either', `age=${age}`])).size; assert.ok(size('small') < size('child') && size('child') < size('teen') && size('teen') < size('adult'));
  const cat = (...x) => cel(at(lookOf(['animal=cat,gray', 'looks=either', ...x]), 'plain', {})); for (const a of ACCENTS) { assert.notEqual(cat(), cat(`accent=${a},red`), a); assert.ok(cat(`accent=${a},red`).includes('#E0574A'), a); } assert.ok(!cat().includes('#E0574A'));
  for (const [bad, like] of [[['animal=rabbit', 'looks=either'], /needs a color too/], [['animal=rabbit,white'], /needs looks=/], [['animal=rabbit,white', 'hair=bob', 'looks=either'], /doesn't have hair=/], [['animal=cat,gray', 'looks=either', 'accent=tail'], /accent needs a color/], [['hair=bob', 'skin=1', 'looks=either', 'accent=tail,red'], /only for animals/]]) assert.throws(() => lookOf(bad), like);
});
test('the sneaker can do everything the others can, and its laces stay off its face', () => {
  for (const m of NAMES.moods) for (const cam of ['wide', 'mid', 'close']) good('shoe', m, { face: 1 }, cam); for (const a of NAMES.arms) for (const pose of NAMES.poses) good('shoe', 'plain', { a: `${a} down`, pose, step: .3 }); for (const h of NAMES.held) { good('shoe', 'plain', { hold: [h, 'r'] }); good('shoe', 'plain', { hold: [h, 'both'] }); }
  for (const a of ['down', 'hold', 'up', 'out', 'hip', 'front']) { const s = cel(at('shoe', 'plain', { a: `${a} ${a}`, face: 1 })), face = s.indexOf('class="f-eyes'), lace = s.indexOf('class="f-arm-l'); assert.ok(face > 0 && lace >= 0); if (lace > face) assert.match(s.slice(lace), /Q\S+ -5 /, a); }
});
test('everybody has a cap and a suit for the pool, children too', () => { for (const n of ['haru', 'mei', 'ken', 'gran', 'jii', 'kid', 'aisha', 'leo', 'tsubasa', 'kitsu']) for (const pose of ['stand', 'walk', 'sit', 'jump']) for (const back of [0, 1]) { good(n, 'happy', { wear: 'swim', hat: 'swim', pose, back }); assert.notEqual(figure(at(n, 'happy', { wear: 'swim', pose })), figure(at(n, 'happy', { pose })), n); } good('penda', 'happy', { hat: 'swim' }); });
test('a face is inside every nearer picture, however small somebody is', () => { for (const n of ['mame', 'sora', 'penny', 'shoe', lookOf(['animal=rabbit,white', 'looks=either', 'age=small'])]) for (const cam of ['mid', 'close']) for (const pose of ['stand', 'sit', 'floor']) { const h = headOf(at(n, 'plain', { pose }, cam)); assert.ok(h.top > -6 && h.bottom < 200, `${n.slice(0, 20)} ${cam} ${pose} ${JSON.stringify(h)}`); } });

test('every voice has a credit, and a page with its terms in the docs', () => {
  const doc = text('docs/VOICES.md'), credits = text('CREDITS.md'), terms = doc.slice(doc.indexOf("## What the voices' terms say")); assert.deepEqual(Object.keys(VOICES).sort(), Object.keys(CAST).sort());
  for (const [k, [id, name]] of Object.entries(CAST)) { assert.ok(Number.isInteger(id)); assert.ok(CREDITS.split(', ').includes('VOICEVOX:' + name), name); assert.ok(credits.includes('VOICEVOX:' + name), `${name} isn't in CREDITS.md`); assert.match(terms, new RegExp('^\\| [^|]*`' + k + '`[^|]*\\|[^|]*' + name + '[^|]*\\| \\[[^\\]]+\\]\\(https://', 'm'), `${k} has no page`); }
  assert.equal(new Set(CREDITS.split(', ')).size, CREDITS.split(', ').length); assert.equal(new Set(Object.values(CAST).map(c => c[0])).size, Object.keys(CAST).length);
});
test('every ready-made person has one voice, and it suits how they look', () => {
  for (const [n, p] of Object.entries(PEOPLE)) { const m = made(n); assert.deepEqual(SUITS[n], [p.voice], n); assert.ok(voicesFor(m.looks, m.age).includes(p.voice), `${n} looks ${m.looks}, ${m.age}, so ${p.voice} doesn't suit`); }
  for (const [n, a] of Object.entries(ANIMALS)) assert.deepEqual(SUITS[n], [a.voice], n); for (const p of Object.values(ALL)) { assert.ok(CAST[p.voice]); assert.notEqual(p.voice, 'T', 'its terms are not settled, so nobody new has it'); }
  for (const looks of ['feminine', 'masculine', 'either']) for (const age of ['small', 'child', 'teen', 'adult', 'older']) assert.ok(voicesFor(looks, age).length >= 2, `${looks} ${age}`);
});
test('the docs list everybody, every part and every voice', () => { for (const [f, t] of Object.entries(DOCS)) assert.equal(text(f), fill(text(f), t), `${f}: run node scripts/people-docs.js`); });

const STORY = (person, cast, who = 'yui') => `# t-rain | N5 | 雨[あめ] | Rain\n@ kind anime\n@ series my-first-local-train 2\n${person}\n${cast}\n[park wide] A park.\n${who} L happy\nユイ> こんにちは。 | Hello.\n`;
const YUI = '@ person yui hair=bob,brown skin=2 looks=feminine top=sweater,green', CASTED = '@ cast ユイ yui O Yui';
const says = (person, cast, like, who) => { const { problems } = parseStories(STORY(person, cast, who)); assert.ok(problems.some(p => like.test(p.message)), JSON.stringify(problems)); };
test('a script can build a person, and the same line is always the same person', () => {
  const read = () => { const r = parseStories(STORY(YUI, CASTED)); assert.deepEqual(r.problems.filter(p => /yui|person|voice|cast/i.test(p.message)), []); return r.stories[0]; }, a = read(), f = a.cast['ユイ'].figure; assert.ok(isMade(f)); assert.equal(a.scenes[0].who[0][0], f); assert.equal(a.cast['ユイ'].voice, 'O'); assert.equal(read().cast['ユイ'].figure, f);
  assert.equal(lookOf('looks=feminine top=sweater,green skin=2 hair=bob,brown'.split(' ')), f, 'the order of the parts makes no difference'); assert.ok(suits(f).includes('O') && !suits(f).includes('B')); good(f, 'happy', { pose: 'walk' });
});
test('a mistake in a person says what to change', () => {
  says(YUI, '@ cast ユイ yui B Yui', /The voice B doesn't suit how yui looks\. Try /); says(YUI + ' hat=big', CASTED, /"hat=big" isn't a part of a person/); says('@ person yui hair=bobb skin=2 looks=either', CASTED, /hair can't be "bobb"/); says('@ person yui hair=bob looks=either', CASTED, /needs skin=/);
  says('@ person haru hair=bob skin=2 looks=either', '', /already a character called haru/); says(YUI + '\n' + YUI, CASTED, /yui is here twice/); says(YUI + '\n' + YUI.replace('yui', 'aya'), CASTED, /looks exactly like somebody else/); says('@ person Yui! hair=bob', '', /short name in small letters/);
  says('', '@ cast ユイ sora B Yui', /sora always has the voice Y/, 'sora'); says('', '@ cast ユイ sora X Yui', /A voice is one of/, 'sora');
});
test('people built in one story are not known in the next', () => { const two = STORY(YUI, CASTED) + '\n' + STORY('', '').replace('t-rain', 't-sun'); assert.ok(parseStories(two).problems.some(p => /"yui" isn't a character/.test(p.message))); });
