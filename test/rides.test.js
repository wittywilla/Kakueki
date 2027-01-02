// Getting around: the facts about buses and trams, and the five games. The journeys themselves are checked in quests.test.js.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { loadContent } from '../server/content.js'; import { parseTokens, plain } from '../client/text.js'; import { wordHelp } from '../client/quest-words.js'; import { ROLE } from '../client/cast.js';
import { BUSES, TRAMS, BAG, LEVELS, steps, fareTo, fareBoard, childFare, LOW } from '../client/ride-rules.js'; import { ROUNDS } from '../client/ride-rounds.js'; import { gear, GEAR_KINDS, thing, THINGS } from '../client/ride-art.js'; import { FRAMES } from '../client/art.js';
const content = loadContent(fileURLToPath(new URL('../content', import.meta.url))), runs = 60;
const every = f => { for (const id in ROUNDS) for (const lv of LEVELS) for (let i = 0; i < runs; i++) for (const q of ROUNDS[id].make(lv)) f(q, `${id} ${lv}`, id, lv); };
const japanese = o => { const out = []; const walk = (x, k) => { if (typeof x === 'string') { if (/[ぁ-ヶ一-龠]/.test(x) && k !== 'en' && k !== 'who') out.push(x); } else if (x && typeof x === 'object') for (const [a, b] of Object.entries(x)) walk(b, a === 'en' || (x.en !== undefined && a === 'en') ? 'en' : a); }; walk(o); return out; };

test('fares rise with distance, and a board has one box for each ticket', () => {
  for (let at = 2; at < 14; at++) { const b = fareBoard(at); assert.deepEqual(b.map(x => x.no), Array.from({ length: at - 1 }, (_, i) => i + 1)); for (let i = 1; i < b.length; i++) assert.ok(b[i].yen <= b[i - 1].yen); for (const x of b) assert.ok(x.yen % 10 === 0 && x.yen === fareTo(x.no, at)); }
  assert.equal(childFare(210), 110); assert.equal(childFare(200), 100); assert.equal(childFare(230), 120);
});
test('what to do at each end matches how the vehicle works', () => {
  assert.deepEqual(steps(BUSES.city, true), { on: 'tap', off: 'none' }); assert.deepEqual(steps(BUSES.temple, true), { on: 'none', off: 'tap' }); assert.deepEqual(steps(BUSES.country, true), { on: 'tap', off: 'tap' }); assert.deepEqual(steps(BUSES.country, false), { on: 'ticket', off: 'pay' }); assert.deepEqual(steps(BUSES.cash, true), { on: 'ticket', off: 'pay' });
  for (const w of [...Object.values(BUSES), ...Object.values(TRAMS)]) for (const card of [true, false]) { const s = steps(w, card); assert.ok([s.on, s.off].some(x => x === 'tap' || x === 'pay'), 'everyone pays somewhere'); if (!w.tap) assert.notEqual(s.on, 'tap'); }
});
test('every game has six levels, each with enough questions, and one right answer', () => {
  const ids = Object.keys(ROUNDS); assert.ok(ids.length >= 4); for (const id of ids) { assert.equal(ROUNDS[id].levels.length, 6); for (const lv of LEVELS) { const l = ROUNDS[id].make(lv); assert.ok(l.length >= 6 && l.length <= 12, `${id} ${lv}: ${l.length}`); } }
  every((q, at) => { const vs = q.options.map(o => o.v); assert.equal(new Set(vs).size, vs.length, at); assert.ok(vs.length >= 2, at); assert.equal(vs.filter(v => v === q.answer).length, 1, `${at}: ${JSON.stringify(q).slice(0, 300)}`); for (const k of ['cue', 'good', 'bad']) assert.ok(q[k].en && q[k].ja, `${at} ${k} in both languages`); for (const o of q.options) { assert.ok(o.ja && o.en, at); if (o.kind) assert.ok(GEAR_KINDS.includes(o.kind)); } if (q.frame) assert.ok(FRAMES[q.frame], q.frame); if (q.thing) assert.ok(THINGS.includes(q.thing), q.thing); if (q.say) assert.ok(ROLE[q.say.who], q.say.who); });
});
test('each level of a game asks different things', () => {
  for (const id in ROUNDS) { const of = LEVELS.map(lv => { const s = new Set(); for (let i = 0; i < runs; i++) for (const q of ROUNDS[id].make(lv)) s.add(plain(q.notice?.[1] || q.read?.ja || q.say?.jp || q.cue.ja).replace(/\d+/g, '#')); return [...s].sort().join(); }); assert.ok(new Set(of).size >= 5, `${id}: ${new Set(of).size} different levels`); }
});
test('catch your stop: the button is right only for your stop', () => { every((q, at, id) => { if (id === 'stop' && q.place) assert.equal(q.answer === 'press', plain(q.say.jp).match(/(?:次は|次、|まもなく)、?(?:はい、)?\s*([^、。でにへ]+)/)?.[1].startsWith(plain(q.place[0]).slice(0, 2)) ?? false, `${at}: ${q.say.jp}`); }); });
test("where's my gate: the right gate was either said or never changed", () => { every((q, at, id) => { if (id !== 'gate') return; const said = q.calls.map(c => plain(c.jp)).join(' '); const mine = q.flights[q.me]; assert.ok(q.answer === mine.gate || said.includes(`${q.answer}番`), at); if (q.answer !== mine.gate) assert.ok(q.calls.some(c => plain(c.jp).includes(plain(mine.city[0])) && plain(c.jp).includes(`${q.answer}番`)), at); assert.equal(new Set(q.flights.map(f => f.gate)).size, q.flights.length); }); });
test('everything to pack has a picture, and both kinds of reason', () => { for (const [k, [ja, en, where, why, whyJa]] of Object.entries(BAG)) { assert.ok(THINGS.includes(k), k); assert.ok(ja && en && why && whyJa && ['cabin', 'hold', 'no'].includes(where), k); } assert.equal(BAG.battery[2], 'cabin'); for (const s of [...THINGS.map(thing), ...GEAR_KINDS.map(gear)]) assert.doesNotMatch(s, /undefined|NaN/); });
test('in the games, every kanji is read and every word can be tapped', () => {
  const known = new Set([...content.items.flatMap(i => i.word ? [i.word, i.kana] : i.kind === 'grammar' ? i.title.split('・') : [i.phrase]), ...'は が を に で へ と も の や か ね よ な から まで より です でした ます だ'.split(' ')]), missing = new Set(), bare = new Set(), seen = new Set();
  const check = s => { if (seen.has(s)) return; seen.add(s); for (const t of parseTokens(s)) { if (t.segs.some(x => !x.r && /[一-龠々]/.test(x.t))) bare.add(t.surface); if (!t.punct && !t.gloss && /[ぁ-ヶ一-龠]/.test(t.surface) && !known.has(t.lemma) && !known.has(t.surface) && !wordHelp(t.surface)) missing.add(t.surface); } };
  for (const id in ROUNDS) japanese({ jp: ROUNDS[id].jp, l: ROUNDS[id].levels }).forEach(check); every(q => { const { way, sign, ...rest } = q; japanese({ ...rest, sign: sign || null }).forEach(check); });
  assert.deepEqual([...bare], []); assert.equal([...missing].join(" "), "");
});
test('the games are on the Games page, and work offline', () => { const sw = readFileSync(new URL('../client/sw.js', import.meta.url), 'utf8'); for (const f of ['rules', 'art', 'play', 'quests', 'trips', 'stamps', 'words', 'rounds', 'games']) assert.ok(sw.includes(`'/ride-${f}.js'`), f); assert.ok(sw.includes("'/ride.css'")); assert.match(readFileSync(new URL('../client/games.js', import.meta.url), 'utf8'), /\.\.\.RIDE_GAMES/); });
test('each new stop leads to a journey at its own level', async () => { globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.Audio ??= class {}; globalThis.document ??= { addEventListener() {}, documentElement: { dataset: {} } }; globalThis.localStorage ??= { getItem: () => null, setItem() {} }; const { tripFor } = await import('../client/stops.js'), { RIDE_STOPS } = await import('../client/ride-trips.js'), { QUESTS } = await import('../client/quests.js'); for (const [k, [quest, lv]] of Object.entries(RIDE_STOPS)) { const s = content.stations.find(s => `${s.line}/${s.name}` === k); assert.ok(s, k); assert.ok(QUESTS.find(q => q.id === quest).levels[lv], k); assert.equal(tripFor(s.id, s).href, `#/play/${quest}/${lv}`); } });
test('a story card that runs low can always be topped up, in words you can look up, and one top-up is enough', () => {
  const src = [LOW.say[0], LOW.ask(120, 210).ja, ...LOW.replies.flatMap(o => [o.jp, o.note.ja])], known = new Set(content.items.flatMap(i => i.word ? [i.word, i.kana] : i.kind === 'grammar' ? i.title.split('・') : [i.phrase]));
  for (const s of src) for (const t of parseTokens(s)) { assert.ok(t.segs.every(x => x.r || !/[一-龠々]/.test(x.t)), t.surface); if (!t.punct && !t.gloss && /[ぁ-ヶ一-龠]/.test(t.surface)) assert.ok(known.has(t.lemma) || known.has(t.surface) || wordHelp(t.surface) || 'は が を に と か です よ'.split(' ').includes(t.surface), t.surface); }
  const fares = [...Object.values(BUSES), ...Object.values(TRAMS)].flatMap(b => (b.yen ? [b.yen] : Array.from({ length: 9 }, (_, i) => fareTo(1, i + 2)))); assert.ok(Math.max(...fares) <= 1120); assert.ok(LOW.replies.some(o => o.tone === 'good'));
});
test('journeys use the story card, never the learner\'s own', () => { for (const f of ['play', 'quests', 'trips', 'games', 'rounds']) assert.doesNotMatch(readFileSync(new URL(`../client/ride-${f}.js`, import.meta.url), 'utf8'), /icCard/, f); const sw = readFileSync(new URL('../client/sw.js', import.meta.url), 'utf8'); assert.ok(sw.includes("'/story-card.js'") && sw.includes("'/story-card.css'")); });

// Each question needs one answer that can be worked out from the screen. These once had two, or hid what was needed.
test('a card, a bill or a bag never has two right answers', async () => {
  const { EITHER } = await import('../client/ride-rules.js'); let note = 0, packed = 0;
  every((q, at, id) => {
    if (id === 'bag' && q.thing && ++packed) assert.ok(!EITHER.includes(q.thing) || q.cue.ja.includes('お勧[すす]め'), `${at}: ${q.thing} can go either way`);
    if (id === 'tap') for (const o of q.options) if (o.v === 'note') { note++; assert.ok(!q.options.some(x => x.v === 'cash'), `${at}: paying in coins is right too`); }
  });
  assert.ok(note && packed, 'both kinds are asked');
  for (const b of Object.values(BUSES)) if (b.tap && b.ticket) assert.match(b.sign, /IC/, 'the sign says what to do with a card');
  assert.ok(BUSES.city.change && !BUSES.temple.change, 'the city bus gives change, and the temple bus does not');
});
const TRAIN = async lv => {
  globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.Audio ??= class {}; globalThis.document ??= { addEventListener() {}, documentElement: { dataset: {} } }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  const { QUESTS } = await import('../client/quests.js'), q = QUESTS.find(x => x.id === 'a-train'), said = [], scenes = [];
  const rest = { lv, say: async (w, t) => { said.push([w, plain(t)]); }, scene: async (n, o) => { scenes.push([n, o]); }, pick: a => a[0], shuffle: a => a, chance: () => false, vary: (k, l) => l[0], choose: async (p, os) => os.find(o => o.tone === 'good').v, tap: async () => true, blank: async () => true, notice: async () => true, stopcall: async () => true, coins: async n => n };
  const end = await q.play(new Proxy(rest, { get: (o, n) => (n in o ? o[n] : async () => undefined) })); return { q, said, scenes, end };
};
test('the train that did not stop: every level says where the train stops, and ends well', async () => {
  const texts = new Set(); for (const lv of LEVELS) { const { q, said, scenes, end } = await TRAIN(lv); assert.ok(q.endings[end], `${lv}: ${end}`); assert.ok(said.some(([w, t]) => w === 'アナウンス' && /止まります|停車|通過|次は/.test(t)), `${lv}: an announcement about the stops`); assert.ok(scenes.every(([n]) => FRAMES[n]), lv); assert.ok(scenes.some(([n]) => n === 'go-railin') && scenes.some(([n]) => n.startsWith('go-rail') && n !== 'go-railin'), `${lv}: on the train and on a platform`); texts.add(said.map(x => x[1]).join()); }
  assert.equal(texts.size, 6, 'a different story at each level');
});
