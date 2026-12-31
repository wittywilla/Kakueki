import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS, GOODS, yen } from '../client/quests.js';
import { parseTokens, plain, hasJapanese, hasKanji } from '../client/text.js';
const pick = a => a[Math.random() * a.length | 0], shuffle = a => [...a].sort(() => Math.random() - .5);
// Every kanji a learner sees must carry a reading.
const read = (src, at) => { for (const t of parseTokens(src)) { assert.ok(!/[[\]=|]/.test(t.surface), `${at}: stray markup in ${t.surface}`); for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${at}: no reading for ${g.t}`); } };
const player = (id, log) => {
  const s = { pick, shuffle, chance: p => Math.random() < p, weather() {}, async act(n) { log.acts.add(n); }, async scan() {},
    async say(who, jp, en) { assert.ok(who && en, id); read(jp, id); assert.ok(hasJapanese(jp)); },
    async choose(q, os) { assert.ok(q && os.length > 1); for (const o of os) { read(o.jp, id); assert.ok(o.en && ['good', 'okay', 'oops'].includes(o.tone), `${id}: ${o.jp}`); if (o.tone !== 'good') assert.ok(o.note || o.v !== undefined); } assert.ok(os.some(o => o.tone === 'good')); return pick(os).v; },
    async blank(q, text, os, answer, after) { assert.equal(text.split('＿＿').length, 2, text); assert.equal(os.filter(o => o === answer).length, 1, `${id}: ${text}`); assert.equal(new Set(os).size, os.length); read(text.replace('＿＿', ''), id); os.forEach(o => read(o, id)); assert.ok(after.split('|')[0] && plain(text)); return Math.random() < .5; },
    async shop({ list, shelf, sale }) { for (const k of [...list, ...shelf]) assert.ok(GOODS[k], k); for (const k of list) assert.ok(shelf.includes(k), `${id}: ${k} is not on the shelf`); const all = Math.random(), items = all < .5 ? [...list] : shuffle(shelf).slice(0, 1 + Math.random() * shelf.length); if (all < .2) items.push(...shelf.filter(k => !items.includes(k) && ['ice', 'purin', 'melonpan', 'ringo', 'choco', 'gyunyu'].includes(k))); const total = items.reduce((a, k) => a + (k === sale ? GOODS[k][2] / 2 : GOODS[k][2]), 0); assert.ok(Number.isInteger(total)); return { items, total, sale }; },
    async pay(n) { assert.ok(n > 0 && n < 10000); return pick(['ic', 'exact', 'change']); },
    async board(ts) { assert.equal(ts.filter(t => t.right).length, 1); ts.forEach(t => read(t.to, id)); return pick(ts).track; } };
  return s;
};
for (const q of QUESTS) test(`${q.id}: every ending can happen and all text is well formed`, async () => {
  const got = new Set(), log = { acts: new Set() }; read(q.title, q.id);
  for (let i = 0; i < 4000; i++) { const e = await q.play(player(q.id, log)); assert.ok(q.endings[e], `${q.id} ended with ${e}`); got.add(e); }
  assert.deepEqual([...got].sort(), Object.keys(q.endings).sort());
});
test('prices are read correctly', () => { for (const [n, r] of [[5, 'ごえん'], [14, 'じゅうよえん'], [100, 'ひゃくえん'], [365, 'さんびゃくろくじゅうごえん'], [600, 'ろっぴゃくえん'], [880, 'はっぴゃくはちじゅうえん'], [1000, 'せんえん'], [3300, 'さんぜんさんびゃくえん'], [8010, 'はっせんじゅうえん']]) assert.equal(yen(n), r); for (const [k, g] of Object.entries(GOODS)) read(g[0], k); });
test('manga: at least three for each level, with readings, translations and either a question or a choice', async () => {
  const { MANGA, SFX } = await import('../client/manga-data.js'); const n = {}, ids = new Set();
  for (const m of MANGA) {
    n[m.level] = (n[m.level] || 0) + 1; ids.add(m.id); read(m.title, m.id);
    if (m.pick) { assert.equal(m.panels.length, 3); assert.ok(m.pick.options.length >= 2); assert.equal(new Set(m.pick.options.map(o => o.end)).size, m.pick.options.length); m.pick.options.forEach(o => { read(o.jp, m.id); assert.ok(o.en && o.note && o.panels.length); }); }
    else { assert.equal(m.panels.length, 4); assert.ok(m.note && m.ask[1].length === 3 && m.ask[1][m.ask[2]]); m.ask[1].forEach(x => read(x, m.id)); }
    for (const p of [...m.panels, ...(m.pick?.options.flatMap(o => o.panels) || [])]) { assert.ok(p.say.length); if (p.sfx) assert.ok(SFX[p.sfx[0]], p.sfx[0]); for (const [side, who, jp, en] of p.say) { read(jp, m.id); assert.ok(['r', 'l', 'box'].includes(side) && en && (side === 'box' || who), jp); } }
  }
  assert.equal(ids.size, MANGA.length); assert.deepEqual(Object.keys(n), ['N5', 'N4', 'N3', 'N2', 'N1']); for (const l in n) assert.ok(n[l] >= 3, l);
});
