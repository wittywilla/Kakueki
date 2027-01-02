import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS as ALL, GOODS, TRIPS, yen } from '../client/quests.js';
const QUESTS = ALL.filter(q => q.play); // the rest have a page and tests of their own
import { FRAMES } from '../client/art.js';
import '../client/ride-art.js';
import { ROLE } from '../client/cast.js';
import { parseTokens, plain, hasJapanese, hasKanji } from '../client/text.js';
import { lifePlayer } from './life-kit.js';
import { abroadPlayer } from './abroad-kit.js';
import { dailyPlayer } from '../scripts/daily-player.js';
import { dailyChecks } from './daily-kit.js';
const { GEAR_KINDS } = await import('../client/ride-art.js');
const pick = a => a[Math.random() * a.length | 0], shuffle = a => [...a].sort(() => Math.random() - .5);
// Every kanji a learner sees must carry a reading.
// The games are played thousands of times and say the same things again and again, so each text is checked once.
const fine = new Set(), read = (src, at) => { if (fine.has(src)) return; for (const t of parseTokens(src)) { assert.ok(!/[[\]=|]/.test(t.surface), `${at}: stray markup in ${t.surface}`); for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${at}: no reading for ${g.t}`); } fine.add(src); };
// Anything a learner reads may come twice: in English, and in Japanese with readings.
const both = (x, id) => { if (x?.ja !== undefined || x?.en !== undefined) { assert.ok(x.en && x.ja, `${id}: ${JSON.stringify(x)}`); read(x.ja, id); assert.ok(hasJapanese(x.ja)); } return x; }, LV = ['NEW', 'N5', 'N4', 'N3', 'N2', 'N1'];
const player = (id, log) => {
  const s = { ...lifePlayer({ read, id, pick }), ...abroadPlayer({ read, id }), ...dailyChecks({ read, id, theme: log.theme }), lv: log.lv || pick(LV), pick, shuffle, chance: p => Math.random() < p, vary: (k, l) => { assert.ok(k && l.length > 1); return pick(l); }, at() {}, async trash() {}, staff(m) { assert.ok(m.id && m.name && m.en); }, theme: log.theme, weather() {}, async act(n) { log.acts.add(n); }, async scan() {},
    async scene(n, o = {}) { both(o.text, id); assert.ok(FRAMES[n], n); log.acts.add(n); }, async tap({ prompt, spots, answer, good, hint }) { [prompt, good, hint, ...spots.map(x => x.note)].forEach(x => x && assert.ok(both(x, id).ja, `${id}: no Japanese for ${x}`)); assert.ok(prompt && good && spots.length > 1); for (const x of spots) { read(x.ja, id); assert.ok(x.en && GEAR_KINDS.includes(x.kind), `${id}: ${x.kind}`); if (x.v !== answer) assert.ok(x.note, `${id}: nothing happens at ${x.v}`); } assert.equal(new Set(spots.map(x => x.v)).size, spots.length); assert.equal(spots.filter(x => x.v === answer).length, 1, `${id}: ${prompt}`); return Math.random() < .6; },
    async stopcall({ who, line, en, sign, goal, goalEn, how }) { assert.ok(en && sign && goalEn && how); assert.ok(who in ROLE); read(line, id); read(goal, id); return Math.random() < .5; },
    async notice({ rows, prompt, options, answer, good }) { assert.ok(both(prompt, id).ja && both(good, id).ja); [...rows, ...options].forEach(x => { read(x[0], id); assert.ok(x[1]); }); assert.equal(options.filter(x => x[2] === answer).length, 1); return Math.random() < .6; },
    async fareboard({ no, board, at }) { read(at[0], id); assert.equal(board.filter(b => b.no === no).length, 1); board.forEach(b => assert.equal(b.yen % 10, 0)); return Math.random() < .6; },
    async say(who, jp, en) { assert.ok(who && en, id); read(jp, id); assert.ok(hasJapanese(jp)); },
    async choose(q, os) { assert.ok(both(q, id) && os.length > 1); os.forEach(o => both(o.note, id)); for (const o of os) { read(o.jp, id); assert.ok(o.en && ['good', 'okay', 'oops'].includes(o.tone), `${id}: ${o.jp}`); if (o.tone !== 'good') assert.ok(o.note || o.v !== undefined); } assert.ok(os.some(o => o.tone === 'good')); return pick(os).v; },
    async blank(q, text, os, answer, after) { assert.equal(text.split('＿＿').length, 2, text); assert.equal(os.filter(o => o === answer).length, 1, `${id}: ${text}`); assert.equal(new Set(os).size, os.length); read(text.replace('＿＿', ''), id); os.forEach(o => read(o, id)); both(q, id); assert.ok((both(after, id).en || after).split('|')[0] && plain(text)); return Math.random() < .5; },
    async shop({ list, shelf, sale }) { for (const k of [...list, ...shelf]) assert.ok(GOODS[k], k); for (const k of list) assert.ok(shelf.includes(k), `${id}: ${k} is not on the shelf`); const all = Math.random(), items = all < .5 ? [...list] : shuffle(shelf).slice(0, 1 + Math.random() * shelf.length); if (all < .2) items.push(...shelf.filter(k => !items.includes(k) && ['ice', 'purin', 'melonpan', 'ringo', 'choco', 'gyunyu'].includes(k))); const total = items.reduce((a, k) => a + (k === sale ? GOODS[k][2] / 2 : GOODS[k][2]), 0); assert.ok(Number.isInteger(total)); return { items, total, sale }; },
    async brief(t, npc) { assert.ok(t && npc); }, going(n) { read(n, id); },
    async screen({ goal, line, keys, answer }) { assert.ok(goal && line[2]); read(line[1], id); keys.forEach(k => { read(k[0], id); assert.ok(k[1]); }); assert.equal(keys.filter(k => k[2] === answer).length, 1, `${id}: ${goal}`); return Math.random() < .6; }, async form({ prompt, facts, rows }) { assert.ok(prompt && facts.length); for (const [ja, en, os, a] of rows) { read(ja, id); os.forEach(o => read(o, id)); assert.ok(en); assert.equal(os.filter(o => o === a).length, 1, `${id}: ${ja}`); assert.equal(new Set(os).size, os.length); } return Math.random() < .6; },
    async street({ line, answer }) { read(line[1], id); assert.match(answer, /^[12][lr]$/); return Math.random() < .6; }, async find({ line, things, answer }) { read(line[1], id); assert.equal(things.filter(t => t[2] === answer[2]).length, 1); assert.equal(new Set(things.map(t => t[2])).size, things.length); return true; }, async number({ line, answer }) { read(line[1], id); assert.ok(answer > 0 && line[2].includes(answer)); return Math.random() < .6; }, async coins(n, t) { both(t, id); assert.ok(n % 5 === 0); return n; },
    async signs({ prompt, signs, answer }) { both(prompt, id); signs.forEach(x => read(x[1], id)); assert.equal(signs.filter(x => x[3] === answer).length, 1); return Math.random() < .6; }, async phone({ title, rows, answer }) { read(title[0], id); rows.forEach(r => { read(r.jp, id); assert.ok(r.en); r.tags?.forEach(t => { read(t[0], id); assert.ok(t[1]); }); }); assert.equal(rows.filter(r => r.v === answer).length, 1); return Math.random() < .6; }, async charge() {}, async ticket({ to, fare, stops }) { const all = [fare, ...stops.map(x => x.fare)]; assert.equal(new Set(all).size, all.length); read(to, id); return pick(all); }, async trains({ to, end, reach }) { assert.ok(to !== end && reach >= 1 && reach <= 3); read(end, id); const k = Math.random() * 3 | 0; return { type: ['local', 'semi', 'express'][k], stops: k < reach }; },
    async pay(n) { assert.ok(n > 0 && n < 10000 && n % 5 === 0); return pick(['ic', 'exact', 'change']); },
    async board(ts) { assert.equal(ts.filter(t => t.right).length, 1); ts.forEach(t => read(t.to, id)); return pick(ts).track; } };
  return s;
};
for (const q of QUESTS) test(`${q.id}: every ending can happen and all text is well formed`, async () => {
  const got = new Set(), log = { acts: new Set() }; read(q.title, q.id); if (q.levels) { assert.deepEqual(Object.keys(q.levels), LV); Object.values(q.levels).forEach(x => both(x, q.id)); Object.values(q.endings).forEach(e => { assert.ok(e[4], `${q.id}: ${e[0]} needs Japanese text`); read(e[4], q.id); }); }
  for (let i = 0; i < 12000; i++) { const e = await q.play(player(q.id, log)); assert.ok(q.endings[e], `${q.id} ended with ${e}`); got.add(e); }
  assert.deepEqual([...got].sort(), Object.keys(q.endings).sort());
});
test('lessons that lead into a trip point at real lessons and trips', async () => {
  const { loadContent } = await import('../server/content.js'), ids = new Set(loadContent('/nonexistent').stations.map(s => s.id));
  for (const [stop, [quest, theme, about]] of Object.entries(TRIPS)) { assert.ok(ids.has(stop), stop); const q = QUESTS.find(x => x.id === quest); assert.ok(q && about); const log = { acts: new Set(), theme }; for (let i = 0; i < 300; i++) assert.ok(q.endings[await q.play(player(quest, log))]); }
});
test('every word in the side quests can be tapped', async () => {
  const { wordHelp } = await import('../client/quest-words.js'), { MANGA_WORDS } = await import('../client/manga-words.js'), { loadContent } = await import('../server/content.js'), c = loadContent('/nonexistent'), known = new Set(c.items.flatMap(i => (i.word ? [i.word] : i.kind === 'grammar' ? i.title.split('・') : []))), missing = new Set(), seen = new Set();
  const see = src => { if (seen.has(src)) return; seen.add(src); for (const t of parseTokens(src)) if (!t.punct && !t.gloss && hasJapanese(t.surface) && !known.has(t.lemma) && !known.has(t.surface) && !MANGA_WORDS[t.surface] && !wordHelp(t.surface)) missing.add(t.surface); };
  for (const q of QUESTS) for (let i = 0; i < 1500; i++) { const p = player(q.id, { acts: new Set() }), two = (...xs) => xs.forEach(x => x?.ja && see(x.ja)), on = f => async o => { see(o.line[1]); return p[f](o); }; await q.play({ ...p, ...dailyPlayer({ line: see }), say: async (w, t) => see(t), blank: async (a, t, os, ans, why) => { two(a, why); see(t.replace('＿＿', ans)); return Math.random() < .5; }, screen: on('screen'), street: on('street'), find: on('find'), number: on('number'), stopcall: async o => { see(o.line); return p.stopcall(o); }, choose: async (a, os) => { two(a, ...os.map(o => o.note)); if (q.levels) os.forEach(o => see(o.jp)); return p.choose(a, os); }, tap: async o => { two(o.prompt, o.good, o.hint, ...o.spots.map(x => x.note)); return p.tap(o); }, scene: async (n, o) => { two(o?.text); return p.scene(n, o); }, notice: async o => { two(o.prompt, o.good); [...o.rows, ...o.options].forEach(x => see(x[0])); return p.notice(o); } }); }
  for (const q of QUESTS) if (q.levels) for (const x of [...Object.values(q.levels), ...Object.values(q.endings).map(e => ({ ja: e[4] }))]) see(x.ja);
  assert.deepEqual([...missing], []);
});
test('every word in the manga can be tapped', async () => {
  const { MANGA } = await import('../client/manga-data.js'), { MANGA_WORDS } = await import('../client/manga-words.js'), { loadContent } = await import('../server/content.js'), c = loadContent('/nonexistent'), known = new Set(c.items.flatMap(i => (i.word ? [i.word] : i.kind === 'grammar' ? i.title.split('・') : []))), missing = new Set();
  for (const m of MANGA) for (const src of [m.title, ...[...m.panels, ...(m.pick?.options.flatMap(o => o.panels) || [])].flatMap(p => p.say.map(l => l[2])), ...(m.asks || []).flatMap(a => [a[0], ...a[1]])]) for (const t of parseTokens(src)) if (!t.punct && !t.gloss && !known.has(t.lemma) && !known.has(t.surface) && !MANGA_WORDS[t.surface] && !c.spoken.words[t.surface]) missing.add(t.surface);
  assert.deepEqual([...missing], []);
});
test('prices are read correctly', () => { for (const [n, r] of [[5, 'ごえん'], [14, 'じゅうよえん'], [100, 'ひゃくえん'], [365, 'さんびゃくろくじゅうごえん'], [600, 'ろっぴゃくえん'], [880, 'はっぴゃくはちじゅうえん'], [1000, 'せんえん'], [3300, 'さんぜんさんびゃくえん'], [8010, 'はっせんじゅうえん']]) assert.equal(yen(n), r); for (const [k, g] of Object.entries(GOODS)) read(g[0], k); });
test('manga comes in many lengths at every level, with longer stories at the easier ones', async () => {
  const { MANGA } = await import('../client/manga-data.js'), { draw } = await import('../client/manga-art.js'), { ROLE } = await import('../client/cast.js');
  for (const l of ['N5', 'N4', 'N3', 'N2', 'N1']) { const sizes = MANGA.filter(m => m.level === l && m.long).map(m => m.panels.length); assert.ok(new Set(sizes).size >= 4 && sizes.includes(2) && Math.max(...sizes) >= 10, `${l}: ${sizes}`); if (l >= 'N4') assert.ok(Math.max(...sizes) >= 16, l); }
  for (const m of MANGA.filter(x => x.long)) m.panels.forEach((p, i) => { const at = `${m.id}, panel ${i + 1}`, art = draw(p); assert.ok(!/NaN|undefined/.test(art), at); assert.match(p.alt || '', /[.?]$/, at); for (const [side, who] of p.say) assert.ok(side === 'box' || who in ROLE, `${at}: ${who}`); });
});
test('manga: at least thirty for each level, with readings, translations and either a question or a choice', async () => {
  const { MANGA, SFX } = await import('../client/manga-data.js'); const n = {}, ids = new Set();
  for (const m of MANGA) {
    n[m.level] = (n[m.level] || 0) + 1; ids.add(m.id); read(m.title, m.id);
    if (m.pick) { assert.equal(m.panels.length, 3); assert.ok(m.pick.options.length >= 2); assert.equal(new Set(m.pick.options.map(o => o.end)).size, m.pick.options.length); m.pick.options.forEach(o => { read(o.jp, m.id); assert.ok(o.en && o.note && o.panels.length); }); }
    else { const asks = m.asks || [m.ask]; if (!m.long) assert.equal(m.panels.length, 4); assert.ok(m.note && asks.length >= (m.panels.length > 5 ? 2 : 1), m.id); for (const [q, o, right] of asks) { assert.ok(q && o.length === 3 && o[right] && new Set(o).size === 3, m.id); if (m.long) read(q, m.id); o.forEach(x => read(x, m.id)); } }
    for (const p of [...m.panels, ...(m.pick?.options.flatMap(o => o.panels) || [])]) { assert.ok(p.say.length); if (p.sfx) assert.ok(SFX[p.sfx[0]], p.sfx[0]); for (const [side, who, jp, en] of p.say) { read(jp, m.id); assert.ok(['r', 'l', 'box'].includes(side) && en && (side === 'box' || who), jp); } }
  }
  assert.equal(ids.size, MANGA.length); assert.deepEqual(Object.keys(n), ['N5', 'N4', 'N3', 'N2', 'N1']); for (const l in n) assert.ok(n[l] >= 30, `${l} has ${n[l]} manga`);
});
