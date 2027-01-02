import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { TOWNS, ITEMS, CHECKED } from '../client/trash-rules.js';
import { PAIRS, TRASH, thing, boxes, month } from '../client/daily-trash.js';
import { PIC_KEYS, picture } from '../client/daily-art.js';
import { DAILY } from '../client/daily.js';
import { dailyArt, dailyShapes } from '../client/daily-stamps.js';
import { dailyChecks } from './daily-kit.js';
import { parseTokens, hasKanji } from '../client/text.js';
const pick = a => a[Math.random() * a.length | 0], shuffle = a => [...a].sort(() => Math.random() - .5), s = { pick, shuffle, chance: p => Math.random() < p, vary: (k, l) => pick(l) };
const read = (src, at) => { for (const t of parseTokens(src)) { assert.ok(!/[[\]=|]/.test(t.surface), `${at}: stray markup in ${t.surface}`); for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${at}: no reading for ${g.t}`); } };
test('trash: at least ten real places, each in a different prefecture, with official pages and the day they were read', () => {
  const all = Object.entries(TOWNS); assert.ok(all.length >= 10); assert.equal(new Set(all.map(([, t]) => t.pref)).size, all.length); assert.match(CHECKED, /^20\d\d-\d\d-\d\d$/);
  for (const [id, t] of all) { read(t.ja, id); read(t.fact[0], id); assert.ok(t.fact[1] && t.fact[2], id); assert.ok(t.from.length >= 2, id); for (const u of t.from) assert.match(u, /^https:\/\/([\w.-]+\.)?(city\.[\w-]+\.(lg\.|okinawa\.)?jp|[\w-]+\.lg\.jp|kamikatsu\.jp|zwtk\.jp|plastics-bunbetsu-fukuoka-city\.jp)\//, id); assert.ok(t.by || t.night || t.station || t.slot, id); if (t.big) { read(t.big.rule, id); read(t.big.ticket, id); assert.ok(t.big.fee % 5 === 0); } }
});
test('trash: every rule points at a category that town has, and says something', () => {
  for (const [id, t] of Object.entries(TOWNS)) { const used = new Set(); for (const [k, [to, why]] of Object.entries(t.items)) { assert.ok(ITEMS[k], `${id}: ${k}`); assert.ok(t.kinds[to], `${id}: ${k} goes to ${to}`); assert.match(why, /[.!?]$/, `${id}: ${k}`); used.add(to); } for (const [k, [ja, en]] of Object.entries(t.kinds)) { read(ja, id); assert.ok(en); assert.ok(used.has(k) || k === 'big', `${id}: nothing goes in ${k}`); } assert.ok(Object.keys(t.items).length >= 15, id); }
  for (const [k, [pic, ja, en]] of Object.entries(ITEMS)) { read(ja, k); assert.ok(en && PIC_KEYS.includes(pic), k); }
});
test('trash: the boxes on offer always include the right one', () => { for (const id of Object.keys(TOWNS)) for (let i = 0; i < 200; i++) { const keys = shuffle(Object.keys(TOWNS[id].items)).slice(0, 5), vs = boxes(s, id, keys).map(x => x.v); for (const k of keys) assert.ok(vs.includes(thing(id, k).to)); assert.ok(vs.length >= 3, id); } });
test('trash: a pair of towns has all its things in both, and at least two go somewhere different', () => { for (const [a, b, keys] of PAIRS) { for (const k of keys) assert.ok(TOWNS[a].items[k] && TOWNS[b].items[k], `${a}, ${b}: ${k}`); const bare = (t, k) => TOWNS[t].kinds[TOWNS[t].items[k][0]][1].split(',')[0]; assert.ok(keys.slice(0, 2).every(k => bare(a, k) !== bare(b, k)), `${a}, ${b}`); } assert.equal(new Set(PAIRS.flatMap(p => p.slice(0, 2))).size >= 8, true); });
test('trash: what a town says about holes and crushing stays the way its own page has it', () => {
  for (const k of ['hiroshima', 'setagaya', 'yokohama', 'nagoya', 'sapporo']) assert.match(TOWNS[k].items.spray[1], /don't make a hole|not to make a hole/, k); assert.match(TOWNS.kamikatsu.items.spray[1], /then make a hole/);
  for (const k of ['sapporo', 'yokohama', 'sendai', 'kyoto']) assert.match(TOWNS[k].items.can[1], /on't crush/, k);
  assert.doesNotMatch(TOWNS.kamikatsu.items.can[1], /crush/, 'Kamikatsu\'s pages say nothing about it'); assert.doesNotMatch(readFileSync('client/daily-trash.js', 'utf8'), /pay for the truck/, 'some city bags carry no fee');
});
test('trash: the calendar is a real month, and the second Tuesday really is the second Tuesday', () => { for (let i = 0; i < 200; i++) { const c = month(s); assert.equal(new Date(Date.UTC(2027, c.m - 1, 1)).getUTCDay(), c.first); for (let n = 1; n <= 4; n++) for (let w = 0; w < 7; w++) { const d = c.nth(n, w); assert.equal(new Date(Date.UTC(2027, c.m - 1, d)).getUTCDay(), w); assert.equal(Math.ceil(d / 7), n); } } });
test('daily: every ending of every visit has a stamp of its own', () => {
  const blank = new Proxy({}, { get: () => () => '<i/>' }), art = dailyArt(blank), shapes = dailyShapes(new Proxy({}, { get: () => () => 'M0 0' }));
  for (const q of DAILY) { assert.ok(q.id.startsWith('d-') && shapes[q.id], q.id); assert.deepEqual(Object.keys(art[q.id] || {}).sort(), Object.keys(q.endings).sort(), q.id); for (const [, en, mood, text] of Object.values(q.endings)) { assert.ok(en && mood && /[.!?]$/.test(text), q.id); } }
});
test('daily: everything on a menu can be opened by its link and comes to an end', async () => {
  for (const q of DAILY) { let list; await q.play(new Proxy({}, { get: (o, n) => (n === 'menu' ? async x => { list = x.list; throw 0; } : () => {}) })).catch(e => { if (e !== 0) throw e; }); assert.ok(list?.length, q.id); assert.ok(list.length < 3 || new Set(list.map(x => x.level)).size > 1, `${q.id} is all at one level`); }
});
test('daily: no drawing has a hole in it', () => { for (const k of PIC_KEYS) for (const o of [undefined, new Set(['cap', 'label', 'rinse', 'crush', 'empty', 'open', 'tie', 'flat', 'set'])]) assert.ok(!/NaN|undefined/.test(picture(k, o)), k); });
test('daily: nothing is opened, filled or eaten before it has been paid for', async () => {
  const seen = [], said = [], s = new Proxy({ menu: async () => 'first', vary: (k, l) => l[said.length % l.length], pick: l => l[0], shuffle: l => l, chance: () => true, choose: async () => 0, blank: async () => true, putin: async o => { said.push(o); return 0; }, bench: async o => { seen.push(o); return 0; } }, { get: (o, k) => (k in o ? o[k] : k === 'then' ? undefined : async () => true) });
  for (const id of ['d-konbini', 'd-konbini', 'd-konbini', 'd-supa']) await DAILY.find(q => q.id === id).play(s);
  assert.ok(seen.length >= 4); for (const { jobs } of seen) { assert.ok(jobs.some(j => j.v === 'pay')); for (const j of jobs.filter(j => ['lid', 'mix', 'eat'].includes(j.v))) assert.ok([j.after].flat().includes('pay'), j.en); }
  for (const { items } of said) { assert.ok(items.some(x => x.to === 'now') && items.some(x => x.to === 'after')); for (const x of items) if (/drinking|biting|opening|making|heating/.test(x.en)) assert.equal(x.to, 'after', x.en); }
});
test('daily: a yukata goes on left over right', async () => {
  let b; const s = new Proxy({ menu: async () => 'yukata', pick: l => l[0], shuffle: l => l, choose: async () => 0, blank: async () => true, bench: async o => { b = o; return 0; } }, { get: (o, k) => (k in o ? o[k] : k === 'then' ? undefined : async () => true) });
  await DAILY.find(q => q.id === 'd-matsuri').play(s); const at = v => b.jobs.find(j => j.v === v); assert.ok(at('left').after.includes('right')); assert.ok(!at('right').after.includes('left')); assert.ok(at('obi').after.includes('left'));
});
test('daily: at least eight places besides the konbini and the supa, each with something for beginners and for later', () => {
  const towns = DAILY.filter(q => !/^d-(konbini|supa|gomi)/.test(q.id)); assert.ok(towns.length >= 8); for (const q of towns) assert.ok(Object.keys(q.endings).length >= 6, q.id);
});

test('every daily place has a question for every level, with three different answers and a reading for every kanji', async () => {
  const { QUESTIONS, LEVELS, helpOf } = await import('../client/daily-levels.js'), { parseTokens, hasKanji } = await import('../client/text.js');
  const read = src => { for (const t of parseTokens(src)) for (const g of t.segs) assert.ok(g.r || !hasKanji(g.t), `no reading: ${g.t} in ${src}`); };
  // Karaoke and the drugstore are being rebuilt in their own files.
  for (const q of DAILY) { if (['d-karaoke', 'd-drug'].includes(q.id)) continue; for (const l of LEVELS) { const list = QUESTIONS[q.id]?.[l]; assert.ok(list?.length >= 2, `${q.id} ${l}`); for (const x of list) { assert.equal(new Set(x.o).size, 3, x.x); assert.equal(x.x.split('＿＿').length, 2, x.x); assert.ok(x.en && x.why, x.x); x.o.forEach(o => read(x.x.replace('＿＿', o))); } } }
  assert.ok(helpOf('NEW').few && helpOf('NEW').english); assert.ok(!helpOf('N5').few); assert.ok(helpOf('N1').bare && helpOf('N2').prompts && !helpOf('N3').prompts);
});

test('Japanese only has Japanese for every prompt in the daily places', async () => {
  const { inJa, PROMPTS, lost } = await import('../client/daily-only.js'), { hasKanji } = await import('../client/text.js'); const miss = new Set(), want = x => { if (typeof x === 'string' && /[A-Za-z]{3}/.test(x) && !inJa(x)) miss.add(x); };
  for (const p of PROMPTS) assert.ok(!hasKanji(p.replace(/[一-龯々]+\[[ぁ-ゖー]+\]/g, '')), `no reading: ${p}`);
  const pick = a => a[Math.random() * a.length | 0], asked = async (...a) => { const o = a.find(x => x && typeof x === 'object' && !Array.isArray(x)) || {}; want(o.prompt); want(o.goal); want(o.text); want(o.hint); for (const x of o.facts || []) want(x); return Math.random() < .6; };
  for (const q of DAILY) { if (['d-karaoke', 'd-drug'].includes(q.id)) continue; for (let i = 0; i < 400; i++) {
    const s = { level: pick(['NEW', 'N5', 'N1']), pick, shuffle: a => [...a].sort(() => Math.random() - .5), chance: x => Math.random() < x, vary: (k, l) => pick(l), menu: async o => pick(o.list).v, brief: async t => want(t), choose: async (t, o) => { want(t); return pick(o).v; }, blank: async t => { want(t); return Math.random() < .6; }, coins: async (n, t, o = {}) => { want(t); want(o.label); }, putin: async o => { await asked(o); return pick([0, 1, 2]); }, bench: async o => { await asked(o); return pick([0, 1, 2]); } };
    await q.play(new Proxy(s, { get: (o, n) => n in o ? o[n] : ['then', 'theme', 'told'].includes(n) ? undefined : asked, set: (o, n, v) => { o[n] = v; return true; } })); } }
  assert.deepEqual([...miss], []); assert.deepEqual([...lost], [], 'nothing the learner needs to know gets lost');
});

test('Fukuoka follows the day: plastic is burnable until January 31, 2027 and has its own bag from February 1', async () => {
  const { rulesOn, CHANGES, today } = await import('../client/trash-rules.js'), before = rulesOn('fukuoka', '2027-01-31'), after = rulesOn('fukuoka', '2027-02-01');
  for (const k of ['tray', 'hanger', 'cap']) { assert.equal(before.items[k][0], 'burn'); assert.equal(after.items[k][0], 'pla'); } assert.ok(after.kinds.pla && after.kinds.burn); assert.match(CHANGES.fukuoka.read, /^2027-01-/);
  assert.equal(today(new Date('2027-01-31T15:30:00Z')), '2027-02-01', 'the day in Japan');
});

test('nobody buys alcohol, and nobody says that food is safe for an allergy', async () => {
  const { readFileSync, readdirSync } = await import('node:fs'); const all = readdirSync('client').filter(f => /^daily-.*\.js$/.test(f)).map(f => readFileSync('client/' + f, 'utf8')).join('\n');
  assert.ok(!/20歳\[さい\] 以上/.test(all)); assert.ok(!/can trust|everybody at the table can eat/.test(all));
});
test('the konbini age check disappears, with its stamps, when a parent hides the topic', async () => {
  const { topics } = await import('../client/daily-talk.js'), q = DAILY.find(x => x.id === 'd-konbini'), ask = async () => { let list; await q.play({ menu: async o => { list = o.list.map(x => x.v); throw new Error('stop'); } }).catch(() => {}); return list; };
  const all = Object.keys(q.endings).length; assert.ok((await ask()).includes('age') && q.endings.age);
  topics.shown = t => t !== 'smoking-alcohol'; try { assert.ok(!(await ask()).includes('age')); assert.ok(!q.endings.age && !q.endings.juicy); assert.equal(Object.keys(q.endings).length, all - 3); } finally { topics.shown = () => true; }
});
