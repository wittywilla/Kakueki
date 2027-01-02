// "Life in Japan": each topic has a lesson, a side quest and something longer to read, and every theme leads somewhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIFE, LIFE_TRIPS } from '../client/life-all.js';
import { FRAMES } from '../client/art.js';
import { loadContent } from '../server/content.js';
import { parseTokens, hasKanji } from '../client/text.js';
import { phones } from '../client/phones.js';
import { toKana } from '../client/kana.js';
const c = loadContent('/nonexistent'), file = n => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
test('every topic has ten phrases and a side quest', () => {
  for (const [stop, [quest, , about]] of Object.entries(LIFE_TRIPS)) {
    if (!stop.startsWith('EK-')) { assert.ok(LIFE.some(q => q.id === quest), quest); continue; } // the very first tap comes before the phrases
    const s = c.stations.find(x => x.id === stop); assert.ok(s, stop); assert.equal(s.items.length, 10, stop); assert.ok(LIFE.some(q => q.id === quest), quest); assert.ok(about);
  }
  // The first tap comes before any lesson, and the temple shares the shrine's.
  for (const q of LIFE) assert.ok(['l-tap', 'l-temple'].includes(q.id) || Object.values(LIFE_TRIPS).some(t => t[0] === q.id), `${q.id} has no lesson`);
});
test('every scene a quest asks for is drawn', () => {
  const src = ['card', 'roads', 'school', 'visit', 'home', 'year', 'holy', 'lesson', 'days', 'rites'].map(n => file(`client/life-${n}.js`)).join('\n'), names = [...src.matchAll(/s\.place\('([^']+)'/g)].map(m => m[1]).concat(LIFE.map(q => q.scene + '-room'));
  for (const n of new Set(names)) { assert.ok(FRAMES[n], `${n} isn't drawn`); if (!n.startsWith('station')) assert.doesNotMatch(FRAMES[n]({}), /NaN|undefined/, n); }
});
test('the longer readings go from N3 to N1, and every kanji has a reading', () => {
  const src = file('content/journeys-life.txt'), levels = new Set([...src.matchAll(/^@ lf-[a-z]+-(n\d)/gm)].map(m => m[1])); assert.deepEqual([...levels].sort(), ['n1', 'n2', 'n3']);
  for (const l of src.split('\n')) {
    if (!/^([^@:/|]*> |\* )/.test(l)) continue; const ja = l.replace(/^[^>*]*> |^\* /, '').split('|')[0];
    for (const t of parseTokens(ja)) for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `no reading for ${g.t} in ${l}`);
  }
});
test('sources are dated, and every landmark that is drawn was checked', () => {
  const d = file('docs/LIFE.md'); for (const x of ['IC cards', 'Roads and driving', 'Bicycles', 'Schools and universities', 'Home and neighbourhood', 'The year and gifts']) assert.match(d, new RegExp(`## ${x}, checked \\d+ \\w+ \\d{4}`));
  for (const x of ['Himeji', 'Tōdai-ji', 'Itsukushima', 'Fushimi Inari', 'Shirakawa-gō']) assert.match(d, new RegExp(`\\| ${x}.*Drawn`));
});
test('タトゥー can be typed and checked', () => { assert.equal(toKana('tatwu'), 'たとぅ'); assert.deepEqual(phones('たとぅー').sounds.map(x => x.p), ['t', 'a', 't', 'u', 'u']); });

// Japanese only: whatever the story tells the learner has to come in Japanese as well.
test('every life story with levels can be played in Japanese only, at every level', async () => {
  const { lifePlayer } = await import('./life-kit.js'), { FRAMES } = await import('../client/art.js'), { parseTokens, hasKanji } = await import('../client/text.js'), any = a => a[Math.random() * a.length | 0], missing = new Set();
  const read = (src, at) => { for (const t of parseTokens(src)) for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${at}: no reading for ${g.t}`); };
  for (const q of LIFE.filter(x => x.levels)) for (const lv of ['NEW', 'N5', 'N4', 'N3', 'N2', 'N1']) {
    const two = (...xs) => xs.forEach(x => { if (x && !(x.en && x.ja)) missing.add(`${q.id} ${lv}: ${JSON.stringify(x)}`); else if (x) read(x.ja, q.id); }), base = lifePlayer({ read, id: q.id, pick: any });
    const s = { ...base, lv, pick: any, shuffle: a => [...a].sort(() => Math.random() - .5), chance: p => Math.random() < p, vary: (k, l) => any(l), at() {}, going() {}, staff() {}, weather() {}, async act() {}, async say(w, ja, en) { assert.ok(en); read(ja, q.id); }, async charge() { return 1000; },
      async choose(p, os) { two(p, ...os.map(o => o.note)); return any(os).v; }, async blank(p, x, os, a, after) { two(p, after); return any([true, false]); }, async number({ prompt }) { two(prompt); return true; }, async coins(n, p, o = {}) { two(p, o.label); return n; }, async pay() { return 'ic'; },
      async screen({ goal }) { two(goal); return any([true, false]); }, async form({ prompt, facts }) { two(prompt, ...facts); return any([true, false]); }, async signs({ prompt }) { two(prompt); return true; }, async scene(n, o = {}) { assert.ok(FRAMES[n]); two(o.text); },
      tapCard: async o => { two(o.prompt); return base.tapCard(o); }, paper: async o => { two(o.prompt, o.note); return base.paper(o); }, sort: async o => { two(o.prompt, ...o.items.map(i => i[3])); return base.sort(o); }, order: async o => { two(o.prompt, o.note, ...o.steps.map(x => x[2])); return base.order(o); },
      walk: async o => { two(o.prompt); return base.walk(o); }, roadsigns: async o => { two(o.prompt, o.note, ...o.signs.map(x => x[1])); return base.roadsigns(o); }, spaces: async o => { two(o.prompt, o.note, o.wrong, ...o.spots.map(x => x[1])); return base.spaces(o); } };
    for (let i = 0; i < 400; i++) { const end = await q.play(s); assert.ok(q.endings[end], `${q.id} ${lv} ended with ${end}`); }
  }
  assert.deepEqual([...missing], []);
});
test('a topic about living in Japan and its story link to each other', async () => {
  globalThis.addEventListener ??= () => {}; globalThis.Audio ??= class { addEventListener() {} };
  const { LINKS, topicsFor } = await import('../client/abroad-links.js'), shell = file('client/sw.js'), all = Object.entries(LINKS).flatMap(([topic, list]) => list.map(([f, href]) => [topic, f, href])).filter(x => x[2].startsWith('#/play/l-'));
  assert.ok(all.length > 15); for (const [topic, f, href] of all) { const id = href.slice(7); assert.ok(LIFE.some(q => q.id === id), id); assert.ok(shell.includes(`'/${f}.js'`), f); assert.ok(topicsFor(id).some(x => x.id === topic), `${id} doesn't link back to ${topic}`); }
  assert.deepEqual(topicsFor('a-nothing'), []);
});
test('life stories use the one Japanese-only system', () => { for (const n of ['tools', 'say', 'all', 'holy', 'lesson', 'days', 'rites']) assert.doesNotMatch(file(`client/life-${n}.js`), /kk-only-ja/, n); assert.match(file('client/life-tools.js'), /from '\.\/japanese-only\.js'/); });
