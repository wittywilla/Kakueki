import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parseTokens, plain, hasJapanese, hasKanji } from '../client/text.js';
import { GESTURES, LEVELS } from '../client/gestures-list.js';
import { FACTS, GROUPS, SIGNING, LOOKS, MARK_WORDS, THING_WORDS, CARE_WORDS, MAP_WORDS } from '../client/gestures-facts.js';
import { SIGN_LESSONS } from '../client/gestures-signs.js';
import { HAND_LESSONS } from '../client/gestures-hands.js';
import { OK, FORMS, PEOPLE, rightFor, spoken } from '../client/gestures-ok.js';
import { TELL, COUNT, ANSWER, fingers } from '../client/gestures-talk.js';
import { gestureHelp } from '../client/gestures-words.js';
import { MARK_NAMES, mark, POSES, person, bow, nod, CARE, care, MAPS, mapMark, THINGS, thing } from '../client/gestures-art.js';
import { SHAPES } from '../client/hand-shapes.js';
import { ROLE } from '../client/cast.js';
import { QUESTS } from '../client/quests.js';
import { wordHelp } from '../client/quest-words.js';
const ALL = { FACTS, GROUPS, SIGNING, LOOKS, MARK_WORDS, THING_WORDS, CARE_WORDS, MAP_WORDS, SIGN_LESSONS, HAND_LESSONS, OK, FORMS, PEOPLE, TELL, COUNT, ANSWER, GESTURES };
const walk = (x, at, f) => { if (x && typeof x === 'object') { f(x, at); for (const [k, v] of Object.entries(x)) walk(v, `${at}.${k}`, f); } };
const strings = (x, at, f) => walk(x, at, (o, a) => { for (const [k, v] of Object.entries(o)) if (typeof v === 'string') f(v, `${a}.${k}`, k); });
const fine = (src, at) => { for (const t of parseTokens(src)) { assert.ok(!/[[\]=|]/.test(t.surface), `${at}: stray markup in ${t.surface}`); for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${at}: no reading for ${g.t} in ${src}`); else assert.match(g.r, /^[ぁ-ゖー]+$/, `${at}: ${g.t}[${g.r}]`); } };

test('everything is said in English and in Japanese, with a reading on every kanji', () => {
  let n = 0;
  walk(ALL, '', (o, at) => { if ('en' in o && 'ja' in o && typeof o.en === 'string') { n++; assert.ok(o.en.trim() && o.ja.trim(), at); assert.ok(hasJapanese(o.ja) || /^[\d\s（）✓○×△◎〒※々〆¥]+$/.test(o.ja) || o.ja === o.en, `${at}: ${o.ja}`); } });
  assert.ok(n > 700, String(n));
  strings(ALL, '', (s, at, k) => { if (k === 'en' || /\.src\./.test(at) || !hasJapanese(s)) return; if (/\.(line|lines\.\d+|say|aloud|thanks|words\.\d+)\.1$/.test(at) || /\.ruleEn$|\.endings\.\w+\.3$|\.icon$/.test(at)) return; if (/^.GESTURES.*\.(en|3)$/.test(at)) return; fine(s, at); });
});
test('every fact has a source that was opened, a picture and a group', () => {
  for (const [id, f] of [...Object.entries(FACTS), ['signing', SIGNING]]) { assert.ok(f.src[0] && /^https?:\/\/\S+\.\S+/.test(f.src[1]), id); assert.match(f.on, /^20\d\d-\d\d-\d\d$/, id); if (id !== 'signing') { assert.ok(GROUPS[f.group], id); assert.ok(f.pic, id); } }
});
test('every picture exists, is drawn whole and has words for anyone who can\'t see it', () => {
  const whole = (svg, at) => { assert.doesNotMatch(svg, /NaN|undefined|null|\[object/, at); assert.equal((svg.match(/<g[ >]/g) || []).length, (svg.match(/<\/g>/g) || []).length, at); assert.match(svg, /^<svg.*<\/svg>$/s, at); };
  for (const k of MARK_NAMES) { whole(mark(k), k); assert.ok(MARK_WORDS[k], k); } for (const k of Object.keys(CARE)) { whole(care(k), k); assert.ok(CARE_WORDS[k], k); } for (const k of Object.keys(MAPS)) { whole(mapMark(k), k); assert.ok(MAP_WORDS[k], k); } for (const k of THINGS) { whole(thing(k), k); assert.ok(THING_WORDS[k], k); }
  const poses = new Set(POSES); let n = 0;
  walk(ALL, '', (o, at) => {
    if (o.m) { n++; assert.ok(MARK_NAMES.includes(o.m), `${at}: ${o.m}`); } if (o.mark && !o.ja) { assert.ok(MARK_NAMES.includes(o.mark), at); }
    if (typeof o.hand === 'string') { n++; assert.ok(SHAPES[o.hand], `${at}: ${o.hand}`); } if (Array.isArray(o.person)) { n++; whole(person(...o.person), at); assert.ok(poses.has(o.person[1]) && LOOKS[o.person[1]], at); }
    if (typeof o.bow === 'number') { whole(bow(o.bow, { kind: o.kind }), at); assert.ok(LOOKS['bow' + o.bow], at); } if (o.nod && typeof o.nod !== 'object') whole(nod(o.nod === true ? 'shiba' : o.nod), at); if (typeof o.care === 'string') assert.ok(CARE_WORDS[o.care], at); if (typeof o.map === 'string') assert.ok(MAP_WORDS[o.map], at); if (typeof o.thing === 'string') assert.ok(THING_WORDS[o.thing], at);
  });
  assert.ok(n > 150, String(n));
});
const answers = (list, at) => { assert.ok(list.length >= 3, at); assert.equal(list.filter(x => x.ok).length, 1, `${at}: one right answer`); for (const x of list) if (!x.ok) assert.ok(x.note?.en && x.note?.ja, `${at}: a wrong answer with no reason`); const words = list.map(x => (x.t ? x.t.en : x.say[0])); assert.equal(new Set(words).size, words.length, at); };
test('lessons: five cards at every level, one right answer each, and something to say', () => {
  for (const [name, L] of Object.entries({ SIGN_LESSONS, HAND_LESSONS })) { assert.deepEqual(Object.keys(L), LEVELS); const qs = new Set(); for (const lv of LEVELS) { assert.equal(L[lv].length, 5, `${name} ${lv}`); for (const c of L[lv]) { const at = `${name} ${lv} ${c.fact}`; assert.ok(FACTS[c.fact], at); answers(c.options, at); assert.ok(c.why.en && c.why.ja, at); qs.add(c.q.en); } } assert.equal(qs.size, 30, `${name}: every question is its own`); }
  for (const lv of LEVELS) { const a = HAND_LESSONS[lv].filter(c => c.aloud); assert.equal(a.length, 1, lv); assert.ok(a[0].line, lv); }
  // Everything in the guide is met in a lesson, so nothing is only a footnote.
  const met = new Set([...Object.values(SIGN_LESSONS), ...Object.values(HAND_LESSONS)].flat().map(c => c.fact)); assert.deepEqual(Object.keys(FACTS).filter(f => !met.has(f)), []);
});
test('OK or not: five rounds at every level, and every answer on offer is explained', () => {
  for (const lv of LEVELS) { const l = OK.filter(x => x.level === lv), three = l.some(x => x.answer === 'some'); assert.equal(l.length, 5, lv); for (const x of l) for (const a of ['fine', 'not', ...(three ? ['some'] : [])]) if (a !== x.also) assert.ok(x.why[a]?.en && x.why[a]?.ja, `${x.id}: ${a}`); assert.ok(new Set(l.map(x => x.answer)).size > 1, `${lv}: not always the same answer`); }
  assert.equal(new Set(OK.map(x => x.id)).size, OK.length);
});
test('a circle is never taught as "safe to eat": on an allergy table it can mean "contains it"', () => {
  for (const x of OK) { const s = JSON.stringify(x.pic); if (/アレルギー/.test(s) && /"m":"maru"/.test(s)) { assert.notEqual(x.answer, 'fine', x.id); assert.ok(x.pic.board?.note || x.answer === 'some', `${x.id}: with no key, nobody can be sure`); } }
});
test('What are they telling you: matches and clashes at every level', () => {
  for (const lv of LEVELS) { const l = TELL.filter(x => x.level === lv); assert.ok(l.length >= 4, lv); assert.ok(l.some(x => x.match) && l.some(x => !x.match), lv); for (const x of l) { assert.ok(x.who && x.line.length === 2 && x.hint && x.why, x.id); assert.ok(x.mean, `${x.id}: two buttons alone can be guessed`); answers(x.mean, x.id); } }
});
test('with an allergy and nothing certain, the careful answer is never wrong', () => {
  const on = OK.filter(x => /アレル/.test(JSON.stringify([x.pic, x.scene]))); assert.ok(on.length >= 4); for (const x of on) { assert.ok(rightFor(x).includes('not'), x.id); assert.ok(!rightFor(x).includes('fine'), x.id); }
});
test('whoever speaks is the one in the picture, and whoever is on the phone has one', () => {
  for (const x of [...TELL, ...ANSWER]) { const p = x.pic; if (x.who && (p.person || p.bow || typeof p.nod === 'string')) assert.equal(p.person?.[0] || p.kind || p.nod, x.who.kind, x.id); if (/on the phone|into the phone|Haru calls/.test(x.scene.en)) assert.match(p.person[1], /^phone/, x.id); }
  for (const f of Object.values(FORMS)) if (/phone/.test(f.scene.en)) assert.match(f.pose, /^phone/); for (const f of Object.values(FORMS)) if (f.pose) assert.ok(POSES.includes(f.pose) && LOOKS[f.pose], f.pose);
  assert.deepEqual(spoken([{ bow: 15 }, { person: ['bear', 'pray'] }], PEOPLE.clerk), [{ bow: 15, kind: 'redpanda' }, { person: ['redpanda', 'pray'] }]);
  for (const x of ANSWER) for (const o of x.options) { const who = o.pic.person?.[0] || o.pic.kind || o.pic.nod; if (who) assert.equal(who, 'penguin', `${x.id}: the answer is the learner's own`); }
});
test('counting shows the palm all the way, and the fingers that are folded', () => {
  assert.deepEqual(Array.from({ length: 11 }, (_, n) => fingers(n)), ['spread front', 'in1 own', 'in2 own', 'in3 own', 'in4 own', 'in5 own', 'in4 own', 'in3 own', 'in2 own', 'in1 own', 'spread front']);
  walk({ COUNT }, '', (o, at) => { if (typeof o.hand === 'string') assert.doesNotMatch(o.hand, /^in\d front/, at); });
});
test('Count with me: ten steps, and four questions at every level', () => {
  for (const lv of LEVELS) { const c = COUNT[lv]; assert.equal(c.words.length, 10, lv); assert.equal(c.ask.length, 4, lv); assert.ok(c.aloud.length === 2, lv); c.ask.forEach((x, i) => answers(x.options, `${lv} ${i}`)); }
});
test('Answer without words: four rounds at every level, each with words to go with the gesture', () => {
  for (const lv of LEVELS) { const l = ANSWER.filter(x => x.level === lv); assert.ok(l.length >= 4, lv); for (const x of l) { answers(x.options, x.id); assert.equal(x.say.length, 2, x.id); } }
});
test('Circle or cross: every form can be filled in with the marks it offers', () => {
  for (const lv of LEVELS) { const f = FORMS[lv]; assert.ok(PEOPLE[f.who], lv); assert.equal(f.marks[0], null, lv); for (const r of f.rows) { assert.ok(f.marks.includes(r.mark), `${lv}: ${r.en}`); assert.ok(r.why.en && r.why.ja, lv); } assert.ok(new Set(f.rows.map(r => r.mark)).size > 1, lv); }
});
test('everyone who speaks has a recorded voice of their own', () => { for (const p of Object.values(PEOPLE)) assert.ok(ROLE[plain(p.ja)], p.en); });
test('each level has its own stamp, and the server knows every one', () => {
  for (const q of GESTURES) { assert.deepEqual(Object.keys(q.endings), LEVELS, q.id); assert.ok(QUESTS.includes(q), q.id); assert.match(q.page, /^#\/gestures\/[a-z]+$/); for (const e of Object.values(q.endings)) { assert.equal(e.length, 4); assert.ok(!hasKanji(e[0]), `${e[0]} needs a reading, and stamps don't show them`); } }
  assert.ok(GESTURES.filter(q => !q.lesson).length >= 4);
});
test('the camera is never used', () => {
  const dir = new URL('../client/', import.meta.url); for (const f of readdirSync(dir).filter(f => /^(gestures|hands|hand-shapes)/.test(f))) assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8'), /getUserMedia|mediaDevices|type: 'file'|type=.?file|capture=/, f);
});
test('these gestures are never called sign language, and sign language is called a language', () => {
  assert.match(SIGNING.en, /full language/); walk({ HAND_LESSONS, TELL, ANSWER, COUNT }, '', (o, at) => { if (typeof o.en === 'string') assert.doesNotMatch(o.en, /sign language/i, at); });
});
test('every word can be tapped for its meaning', async () => {
  const { loadContent } = await import('../server/content.js'), c = loadContent('/nonexistent'), known = new Set(c.items.flatMap(i => (i.word ? [i.word] : i.kind === 'grammar' ? i.title.split('・') : []))), missing = new Map();
  const see = src => { for (const t of parseTokens(src)) if (!t.punct && !t.gloss && hasJapanese(t.surface) && !known.has(t.lemma) && !known.has(t.surface) && !gestureHelp(t) && !wordHelp(t.surface)) missing.set(t.surface, src); };
  walk({ FACTS, SIGNING, SIGN_LESSONS, HAND_LESSONS, OK, FORMS, TELL, COUNT, ANSWER }, '', (o, at) => { if (typeof o.ja === 'string' && !/options|\.rows/.test(at)) see(o.ja); if (typeof o.full === 'string') see(o.full); for (const k of ['line', 'say', 'aloud', 'thanks']) if (Array.isArray(o[k]) && typeof o[k][0] === 'string') see(o[k][0]); for (const l of o.lines || []) see(l[0]); });
  if (process.env.SHOW_MISSING) console.log(JSON.stringify([...missing])); assert.deepEqual([...missing.keys()], []);
});
