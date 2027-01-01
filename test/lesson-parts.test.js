import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { S, lesson, content, explain, know, knowsUpTo, lessonsOf, run, check, sane, typed } from './lesson-kit.js';
import { D, pickForm, strength, odd, traps } from '../client/drills.js'; import { sentencesFor, particleAt, setMates, split } from '../client/sentences.js'; import { TALKS, PLACES } from '../client/exchanges.js';
import { slip } from '../client/near.js'; import { parseTokens, hasKanji, plain } from '../client/text.js'; import { today, trickyCards, SIZES } from '../client/today.js'; import { teach } from '../client/learn.js'; import { engine } from '../client/core.js';
const fixture = JSON.parse(readFileSync(new URL('./fixtures/vocab-examples.json', import.meta.url), 'utf8')).items.map(x => ({ ...content.items.find(i => i.kind === 'vocab' && i.word === x.word), ...x, id: content.items.find(i => i.kind === 'vocab' && i.word === x.word).id })), real = fixture.map(i => S.items.get(i.id)), words = content.items.filter(i => i.kind === 'vocab'), fresh = () => ({ recent: [], miss: new Map(), right: new Map(), used: new Map() });
const learner = () => { knowsUpTo(content.stations.find(s => s.id === 'N5-12')); S.settings = { typing: 'advanced' }; setMates([]); };

test('a word\'s own examples come first, and a word without any still works', () => {
  learner(); for (const i of fixture) S.items.set(i.id, i);
  const [umbrella, wake] = fixture; assert.deepEqual(new Set(sentencesFor(umbrella).slice(0, 2).map(e => e.en)), new Set(umbrella.examples.map(e => e.en)));
  assert.equal(plain(split(sentencesFor(wake)[0].jp)[1]), '起きています', 'marked words can be several pieces long');
  setMates(fixture); for (const make of [D.context, D.wordGap]) { const q = make(umbrella, fresh()); assert.ok(q, 'built'); check({ ...q, item: umbrella, kind: q.kind || (make === D.context ? 'context' : 'wordGap') }, 'fixture'); }
  const card = teach(umbrella).textContent; assert.match(card, /forgot my umbrella|take an umbrella/); assert.match(card, /for rain or sun/); sane(card, 'card');
  const bare = words.map(i => ({ ...i, examples: undefined, note: undefined })).find(i => !sentencesFor(i).length); assert.ok(bare); sane(teach(bare).textContent, bare.id); const q = pickForm(bare, 'recall', fresh()); assert.ok(q); check(q, bare.id);
  const { out } = run(fixture.concat(words.filter(i => !fixture.some(f => f.id === i.id)).slice(0, 3))); assert.ok(out.length > 6); for (const q of out) if (q.kind) check(q, 'with examples');
  for (const i of real) S.items.set(i.id, i);
});

test('typing follows the learner\'s setting', () => {
  for (const line of ['KANA', 'N5', 'N3', 'N1']) for (const l of lessonsOf(line).filter((_, n) => n % 9 === 0)) { knowsUpTo(l.station); S.settings = { typing: 'never' }; assert.ok(!run(l.items).out.some(typed), `${l.where} types though it's off`); S.settings = { typing: 'always' }; assert.ok(run(l.items).out.filter(typed).length > 1, `${l.where} barely types`); }
});

test('there\'s something to say aloud whenever speaking works', () => {
  engine().voices.push({ id: '0', name: 'Test', recorded: true }); Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia() {} }, configurable: true });
  for (const l of lessonsOf('KANA', 'N5', 'N4', 'N3', 'N2', 'N1', 'EK', 'TK').filter((l, n) => n % 3 === 0 || l.station.line === 'KANA')) { knowsUpTo(l.station); S.settings = { typing: 'advanced' }; const { out } = run(l.items, { talk: true }), said = out.filter(q => q.speak); for (const q of out) if (q.kind) check(q, l.where); if (l.station.line !== 'KANA') assert.ok(said.length, `${l.where}: nothing to say`); assert.ok(said.length <= 3, l.where); assert.equal(new Set(said.map(q => q.speak.text)).size, said.length, `${l.where}: says the same thing twice`); }
  engine().voices.length = 0; delete navigator.mediaDevices;
});

test('a lesson done again still builds and varies', () => {
  for (const l of lessonsOf('KANA', 'N5', 'N4', 'N3', 'N2', 'N1').filter((_, n) => n % 7 === 0)) { knowsUpTo(l.station); for (const i of l.items) know(i.id, 12); S.settings = { typing: 'advanced' }; const { out } = run(l.items); assert.ok(out.length >= Math.min(5, l.items.length), l.where); assert.ok(!out.some(q => q.teach), `${l.where} teaches what's known`); for (let n = 1; n < out.length; n++) assert.ok(!out[n].kind || out[n].kind !== out[n - 1].kind, `${l.where}: ${out[n].kind} twice`); }
});

test('exercises get harder as a word gets stronger, and ease off after a miss', () => {
  learner(); const hard = new Set(['copy', 'finishIt', 'write', 'gapType', 'typeGap', 'typeSentence', 'dictation', 'spell', 'sentence', 'build', 'choose', 'wordGap']), list = words.filter(i => i.level === 'N5' && sentencesFor(i).length).slice(0, 60);
  const share = (s, miss) => { let n = 0; for (const i of list) { s ? know(i.id, s) : ['recognise', 'produce'].forEach(k => S.cards.delete(i.id + '\n' + k)); const ctx = fresh(); if (miss) ctx.miss.set(i.id, 2); if (hard.has(pickForm(i, 'check', ctx)?.kind)) n++; } return n / list.length; };
  const fresh0 = share(0), strong = share(40), slipped = share(40, true); assert.ok(strong > fresh0 + .15, `new ${fresh0}, strong ${strong}`); assert.ok(slipped <= strong, `after a miss ${slipped}, before ${strong}`);
  assert.ok(strength(list[0]) > 0);
});

test('a slip in spelling is named', () => {
  for (const [a, b, want] of [['きて', 'きって', /っ/], ['おばさん', 'おばあさん', /あ|long/i], ['がさ', 'かさ', /か/], ['ねこ', 'ねこ', /^$/]]) { const s = slip(a, b); assert.match(s || '', want, `${a} for ${b}: ${s}`); sane(s || '', a); }
  for (const i of words.filter((_, n) => n % 11 === 0)) for (const t of traps(i.kana)) { assert.notEqual(t, i.kana); assert.ok(slip(t, i.kana), `${t} for ${i.kana}`); }
});

test('particle questions say why and never offer a second right answer', () => {
  const at = (src, p) => { const t = parseTokens(src); return particleAt(t, t.findIndex(x => x.surface === p), ''); };
  assert.match(at('電車[でんしゃ] で 会社[かいしゃ] へ 行[い]きます 。', 'で').why, /use/); assert.match(at('パン を 食[た]べます 。', 'を').why, /パン/); assert.match(at('猫[ねこ] が 好[す]き です 。', 'が').why, /好き/);
  assert.ok(!(at('部屋[へや] に 猫[ねこ] が います 。', 'に')?.wrong || []).includes('へ')); let n = 0;
  for (const g of content.items.filter(i => i.kind === 'grammar')) for (const e of g.examples) { const t = parseTokens(e.jp.replace(/[{}]/g, '')); t.forEach((x, k) => { const r = particleAt(t, k, e.en); if (!r) return; n++; sane(r.why, g.id); assert.ok(r.why.length > 15 && r.wrong.length >= 2 && !r.wrong.includes(x.surface), `${g.id} ${x.surface}`); assert.equal(new Set(r.wrong).size, r.wrong.length); }); } assert.ok(n > 300, String(n));
});

test('conversations read well and can be built', () => {
  assert.ok(TALKS.length >= 50); for (const t of TALKS) { assert.ok(PLACES.includes(t.where) || t.where, t.a); for (const [jp, en] of [[t.a, t.aEn], [t.b, t.bEn]]) { assert.ok(en && /[.?!…"”]$/.test(en), en); sane(plain(jp), jp); for (const k of parseTokens(jp)) for (const s of k.segs) assert.ok(s.r || !hasKanji(s.t), `${jp}: ${s.t} has no reading`); } }
  for (const level of ['N5', 'N4', 'N3', 'N2', 'N1']) assert.ok(TALKS.filter(t => t.level === level).length >= 12, level); for (const s of new Set(TALKS.map(t => t.set))) assert.ok(TALKS.filter(t => t.set === s).length >= 3, `set ${s}`);
});

test('the odd one out really is odd', () => { let n = 0; for (const l of lessonsOf('N5', 'N4', 'N3')) { knowsUpTo(l.station); const q = odd(l.items); if (!q) continue; n++; check({ ...q, kind: 'odd' }, l.where); } assert.ok(n > 20, String(n)); });

test('tricky ones are what was missed lately, worst first', () => {
  S.cards = new Map(); const now = Date.now(), [a, b, c, d] = words; know(a.id, 30); know(b.id, 2, { rating: 1, last: now - 36e5 }); know(c.id, 3, { rating: 3, lapses: 3, last: now - 864e5 }); know(d.id, 2, { rating: 1, lapses: 2, last: now - 36e5 });
  const ids = [...new Set(trickyCards(now).map(x => x.item))]; assert.equal(ids[0], d.id); assert.ok(ids.includes(b.id) && ids.includes(c.id) && !ids.includes(a.id));
});

test('today always has something new, something to hear or say, and a treat', () => {
  S.data = { progress: { other: { hiragana: { learned: 46 } } }, scenes: {} }; S.user = { name: 'x' };
  for (const at of ['N5-02', 'N4-03', 'N3-04', 'N1-02']) { const st = content.stations.find(s => s.id === at); knowsUpTo(st); S.settings = { line: st.line, level: st.line };
    for (const size of Object.keys(SIZES)) { const p = today(+size), ids = p.map(x => x.id); assert.deepEqual(ids.filter(i => /^(lesson|talk|fun)$/.test(i)), ['lesson', 'talk', 'fun'], `${at} ${size}: ${ids}`); assert.equal(new Set(ids).size, ids.length); for (const x of p) { assert.ok(x.name && x.about && (x.run || x.href), x.id); sane(x.name + x.about, at); } assert.deepEqual(today(+size).map(x => x.name), p.map(x => x.name), 'the same all day'); }
    assert.ok(!today(10).some(x => x.id === 'review')); for (const c of [...S.cards.values()].slice(0, 6)) c.due = Date.now() - 1; assert.equal(today(10)[0].id, 'review'); }
});
