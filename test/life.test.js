// "Life in Japan": each topic has a lesson, a side quest and something longer to read, and every theme leads somewhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIFE, LIFE_TRIPS } from '../client/life.js';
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
