import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS as ALL, GOODS, TRIPS, yen } from '../client/quests.js';
import { FRAMES } from '../client/art.js';
import '../client/ride-art.js';
import { ROLE } from '../client/cast.js';
import { parseTokens, plain, hasJapanese, hasKanji } from '../client/text.js';
import { lifePlayer } from './life-kit.js';
import { abroadPlayer } from './abroad-kit.js';
import { dailyPlayer } from '../scripts/daily-player.js';
import { dailyChecks } from './daily-kit.js';
const { GEAR_KINDS } = await import('../client/ride-art.js');
import { QUESTS, read, player } from './quest-kit.js';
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
