import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PSAS, WHO, psaById, pickPsa } from '../client/psa-list.js';
import { FACTS, KINDS, ADVICE, CHECKED } from '../client/psa-facts.js';
import { LITTER } from '../client/litter-bag.js';
import { SCENE_KEYS, scene } from '../client/litter-art.js';
import { poster, board, adFrame, adFrames, thumb } from '../client/psa-art.js';
import { QUESTS } from '../client/quests.js';
import { ROLE } from '../client/cast.js';
import { parseTokens, hasKanji, hasJapanese } from '../client/text.js';
const LEVELS = ['NEW', 'N5', 'N4', 'N3', 'N2', 'N1'], code = f => readFileSync(new URL('../client/' + f, import.meta.url), 'utf8');
const read = (src, at) => { assert.ok(src && hasJapanese(src), `${at}: no Japanese`); for (const t of parseTokens(src)) { assert.ok(!/[[\]=|]/.test(t.surface), `${at}: stray markup in ${t.surface}`); for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${at}: no reading for ${g.t}`); else assert.match(g.r, /^[ぁ-んァ-ヶー]+$/, `${at}: ${g.r}`); } };
const both = (x, at) => { assert.ok(x.en, `${at}: no English`); read(x.ja, at); if (x.full) read(x.full, at); }, pair = (x, at) => { read(x[0], at); assert.match(x[1], /[a-z]/i, `${at}: no English`); };
const line = (l, at) => { assert.ok(!l[0] || l[0] in WHO, `${at}: nobody is called ${l[0]}`); pair([l[1], l[2]], at); };
const ends = q => Object.entries(q.story.nodes).filter(([, n]) => n.end), asks = q => Object.entries(q.story.nodes).filter(([, n]) => !n.end);
// Every line that can be tapped word by word.
const tapped = [...PSAS.flatMap(x => LEVELS.flatMap(lv => x.levels[lv].lines.map(l => l[1]))), ...LITTER.flatMap(q => Object.values(q.story.nodes).flatMap(n => [...LEVELS.flatMap(lv => n.lines[lv].map(l => l[1])), ...(n.mend?.then ? [n.mend.then.line[1]] : []), ...(n.mend ? [...LEVELS.flatMap(lv => n.mend.reply[lv].map(l => l[1])), ...n.mend.options.filter(o => o.ok).flatMap(o => [o.say[0], (o.full || o.say)[0]])] : [])]))];

test('litter: every fact names its place, its official page and the day it was read', () => {
  const official = /^https:\/\/([\w-]+\.)*(city\.[\w-]+\.(lg\.jp|tokyo\.jp)|metro\.tokyo\.lg\.jp|env\.go\.jp|[\w-]+\.go\.jp|pref\.[\w-]+\.(lg\.)?jp)\//;
  for (const [id, f] of Object.entries(FACTS)) { assert.ok(KINDS[f.kind], id); assert.ok(f.place[0], id); read(f.place[1], id); both(f, id); assert.ok(f.full, id); assert.ok(f.src[0] && f.phrase, id); assert.match(f.src[1], official, id); assert.equal(f.on, CHECKED); assert.match(f.on, /^20\d\d-\d\d-\d\d$/); }
  Object.values(KINDS).forEach(k => both(k, k.en)); both(ADVICE, 'advice'); const used = new Set([...PSAS.flatMap(x => x.facts), ...LITTER.flatMap(q => ends(q).flatMap(([, n]) => n.facts))]);
  for (const id of used) assert.ok(FACTS[id], id); assert.deepEqual(Object.keys(FACTS).filter(id => !used.has(id)), [], 'never shown'); });
test('litter: an administrative fine is never called a criminal one', () => { for (const f of Object.values(FACTS)) if (/過料/.test(f.phrase)) assert.ok(/過料/.test(f.full) && !/罰金/.test(f.full + f.ja) && !/crim/i.test(f.en)); });
test('litter: every notice has all six levels, a question with one right answer, and its picture', () => {
  assert.equal(new Set(PSAS.map(x => x.id)).size, PSAS.length);
  for (const x of PSAS) { both(x.title, x.id); both(x.alt, x.id); assert.ok(x.where.length && x.facts.length, x.id); assert.equal(psaById(x.id), x); assert.deepEqual(Object.keys(x.levels), LEVELS);
    for (const lv of LEVELS) { const v = x.levels[lv], at = `${x.id} ${lv}`; v.lines.forEach(l => line(l, at)); if (x.form === 'ad') assert.equal(v.lines.length, adFrames(x.art), at); both(v.ask.q, at); both(v.ask.why, at); assert.match(v.ask.q.en, /^[A-Z].*\?$|funny|tell you/, at); assert.ok(v.ask.o.length >= 3); v.ask.o.forEach(o => pair(o, at)); assert.equal(new Set(v.ask.o.map(o => o[0])).size, v.ask.o.length, at); }
    for (const svg of [thumb(x.form, x.art), ...(x.form === 'ad' ? Array.from({ length: adFrames(x.art) }, (_, i) => adFrame(x.art, i)) : [x.form === 'poster' ? poster(x.art) : board(x.art)])]) { assert.match(svg, /^<svg/); assert.ok(!/NaN|undefined/.test(svg), x.id); } } });
test('litter: every story works at every level, and every ending is explained', () => {
  for (const q of LITTER) { const nodes = q.story.nodes; assert.ok(q.id.startsWith('g-') && q.page === '#/psa/story/' + q.id); assert.ok(QUESTS.includes(q)); read(q.title, q.id); both(q.about, q.id);
    for (const [k, n] of Object.entries(nodes)) { const at = `${q.id} ${k}`; assert.ok(SCENE_KEYS.includes(n.art), at); assert.deepEqual(Object.keys(n.lines), LEVELS, at); for (const lv of LEVELS) { assert.ok(n.lines[lv].length, at); n.lines[lv].forEach(l => line(l, `${at} ${lv}`)); }
      if (!n.end) { both(n.ask, at); assert.ok(n.options.length > 1); n.options.forEach(o => { pair(o.say, at); if (o.full) pair(o.full, at); assert.ok(nodes[o.to], `${at} leads to ${o.to}`); }); continue; }
      assert.ok(q.endings[n.end], at); both(n.happened, at); assert.ok(n.facts.length, at); if (n.good) continue;
      both(n.why, at); both(n.instead, at); assert.ok(['light', 'serious', 'funny'].includes(n.tone), `${at}: ${n.tone}`); assert.ok(SCENE_KEYS.includes(n.mend.art), at); both(n.mend.prompt, at); assert.equal(n.mend.options.filter(o => o.ok).length, 1, at); for (const o of n.mend.options) { pair(o.say, at); if (o.full) pair(o.full, at); if (!o.ok) both(o.note, at); } for (const a of [n.mend.done, n.mend.then?.art]) assert.ok(!a || SCENE_KEYS.includes(a), at); if (n.mend.then) line(n.mend.then.line, at); for (const lv of LEVELS) n.mend.reply[lv].forEach(l => line(l, `${at} ${lv}`)); } }
  for (const k of SCENE_KEYS) assert.ok(!/NaN|undefined/.test(scene(k)), k); });
test('litter: every ending can be reached from the start, and only those', () => {
  for (const q of LITTER) { const got = new Set(), seen = new Set(), walk = k => { if (seen.has(k)) return; seen.add(k); const n = q.story.nodes[k]; n.end ? got.add(n.end) : n.options.forEach(o => walk(o.to)); }; walk(q.story.start); assert.deepEqual([...got].sort(), Object.keys(q.endings).sort()); assert.equal(seen.size, Object.keys(q.story.nodes).length, 'a scene nobody can see'); assert.deepEqual(Object.keys(q.names).sort(), Object.keys(q.endings).sort()); Object.values(q.names).forEach(n => read(n, q.id)); assert.ok(ends(q).some(([, n]) => n.good) && ends(q).some(([, n]) => !n.good) && asks(q).length); } });
test('litter: every word can be tapped', async () => {
  const { wordHelp } = await import('../client/quest-words.js'), { loadContent } = await import('../server/content.js'), known = new Set(loadContent('/nonexistent').items.flatMap(i => (i.word ? [i.word] : i.kind === 'grammar' ? i.title.split('・') : []))), missing = new Set();
  for (const src of tapped) for (const t of parseTokens(src)) if (!t.punct && !t.gloss && hasJapanese(t.surface) && !known.has(t.lemma) && !known.has(t.surface) && !wordHelp(t.surface)) missing.add(t.surface);
  assert.deepEqual([...missing], []); });
test('litter: everyone who speaks has a voice', () => { const own = ['', 'ミケ', 'モバイルバッテリー']; for (const w of Object.keys(WHO)) assert.ok(own.includes(w) || ROLE[w], w); });
test('litter: nothing here can take away points, streaks, stamps or progress', () => {
  for (const f of ['psa.js', 'psa-kit.js', 'litter.js']) { const s = code(f), calls = [...s.matchAll(/api\('([^']+)'/g)].map(m => m[1]); assert.deepEqual(calls, f === 'litter.js' ? ['scenes'] : [], f); assert.ok(!/streak\b|cards\.delete|method: *'DELETE'|wallet *[-+*]=|\bspend\b/.test(s), f); assert.ok(!/showModal/.test(s) || f === 'psa.js', f); } });
test('litter: going back to an ending only ever adds to it, and points are given once', async () => {
  const { start } = await import('./litter-kit.js'), s = await start(); try { let last = 0; for (const q of LITTER) for (const end of Object.keys(q.endings)) for (const turn of [1, 2]) { const r = await s.post('scenes', { id: q.id, ending: end, day: '2027-01-01' }); assert.equal(r.scenes[q.id][end], turn); const now = JSON.stringify(r.wallet).match(/\d+/g)?.map(Number).reduce((a, b) => a + b, 0) || 0; assert.ok(now >= last, 'points went down'); if (turn === 2) assert.equal(now, last); last = now; } const bad = await s.raw('scenes', { id: 'g-bag', ending: 'nothing', day: '2027-01-01' }); assert.ok(bad.status >= 400); } finally { await s.stop(); } });
test('litter: notices take turns, and never come back the same day', async () => {
  const list = ['a', 'b', 'c'].map(id => ({ id, form: 'poster', where: ['station'] })), mix = a => [...a], now = 1e12, H = 36e5;
  assert.equal(pickPsa('poster', 'station', { list, seen: {}, now, mix }).id, 'a'); assert.equal(pickPsa('poster', 'station', { list, seen: { a: { shown: now - H } }, now, mix }).id, 'b'); assert.equal(pickPsa('poster', 'station', { list, seen: { a: { shown: now - 90 * H }, b: { shown: now - 60 * H }, c: { opened: now - 99 * H } }, now, mix }).id, 'c');
  assert.equal(pickPsa('poster', 'station', { list, seen: Object.fromEntries(list.map(x => [x.id, { shown: now - H }])), now, mix }), null); assert.equal(pickPsa('ad', 'station', { list, seen: {}, now, mix }), null); assert.equal(pickPsa('poster', 'moon', { list, seen: {}, now, mix }), null); });
test('litter: all its files are kept for use without a connection', () => { const sw = code('sw.js'); for (const f of ['psa.js', 'psa-kit.js', 'psa-list.js', 'psa-facts.js', 'psa-art.js', 'psa-words.js', 'psa.css', 'litter.js', 'litter-bag.js', 'litter-art.js', 'litter-stamps.js']) assert.ok(sw.includes(`'/${f}'`), f); });
