import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { RULES, KINDS, LAWYER } from '../client/manners-rules.js';
import { TAKE } from '../client/manners-take.js';
import { MANNERS } from '../client/manners-list.js';
import { place, snap, signPic, PLACE_NAMES } from '../client/manners-art.js';
import { parseTokens, hasKanji, hasJapanese } from '../client/text.js';
const LEVELS = ['NEW', 'N5', 'N4', 'N3', 'N2', 'N1'];
// Every pair has both languages, and every kanji has a reading. Gives back all the Japanese it finds.
const read = (src, at) => { assert.ok(hasJapanese(src), `${at}: no Japanese`); for (const t of parseTokens(src)) { assert.ok(!/[[\]=|]/.test(t.surface), `${at}: stray markup in ${t.surface}`); for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${at}: no reading for ${g.t}`); } };
function walk(x, at, out = []) {
  if (Array.isArray(x)) { if (x.length === 2 && x.every(y => typeof y === 'string')) { read(x[0], at); assert.ok(x[1] && !hasJapanese(x[1]), `${at}: needs English`); out.push(x[0]); } else x.forEach((y, i) => walk(y, `${at}.${i}`, out)); }
  else if (x && typeof x === 'object') { if ('ja' in x || 'en' in x) { assert.ok(x.en && x.ja, `${at}: one language is missing`); read(x.ja, at); out.push(x.ja); } for (const [k, v] of Object.entries(x)) if (!['en', 'ja', 'art', 'shot', 'at', 'src'].includes(k)) walk(v, `${at}.${k}`, out); }
  return out;
}
test('every rule has a kind, a source and the date it was checked', () => {
  for (const [id, r] of Object.entries(RULES)) { assert.ok(KINDS[r.kind], id); assert.match(r.on, /^20\d\d-\d\d-\d\d$/, id); assert.ok(new Date(r.on) <= new Date(), id); assert.ok(hasJapanese(r.src[0]), id); assert.match(r.src[1], /^https:\/\/[^\s]+$/, id); assert.ok(r.en && r.ja, id); read(r.ja, id); if (r.full) read(r.full, id); }
  walk([LAWYER], 'notice'); walk(Object.values(KINDS).map(k => ({ en: k.about, ja: k.aboutJa })), 'kinds');
});
test('nothing that could not be confirmed is taught', () => { const all = JSON.stringify([RULES, TAKE]); for (const no of ['10,000', '一万円', '1万円', 'illegal']) assert.ok(!all.includes(no), no); });
test('May I take this? has its own situations at every level: one to take, one to ask about, one to put the camera away', () => {
  assert.equal(new Set(TAKE.map(x => x.id)).size, TAKE.length);
  for (const l of LEVELS) { const mine = TAKE.filter(x => x.level === l); assert.deepEqual([...new Set(mine.map(x => x.answer))].sort(), ['ask', 'away', 'take'], l); assert.deepEqual([...new Set(mine.map(x => x.place))].sort(), ['lane', 'museum', 'platform'], l); }
  for (const x of TAKE) {
    walk(x, x.id); assert.ok(RULES[x.rule], `${x.id}: ${x.rule}`); assert.deepEqual(Object.keys(x.why).sort(), ['ask', 'away', 'take']); assert.ok(x.look.length >= 2, x.id);
    for (const a of x.look) { assert.ok(a.text || a.note); for (const b of x.look) if (a !== b) assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) >= 68, `${x.id}: two circles are too close to press on a small phone`); assert.ok(a.at[0] >= 32 && a.at[0] <= 448 && a.at[1] >= 30 && a.at[1] <= 270, x.id); }
    const [a, b, c, d] = x.shot; assert.ok(a >= 0 && b >= 0 && a + c <= 480 && b + d <= 300, `${x.id}: the photo reaches outside the picture`);
    if (x.answer === 'ask') { assert.equal(x.ask.options.filter(o => o.ok).length, 1); for (const o of x.ask.options) assert.ok(o.ok || o.note); if (!x.ask.yes) assert.ok(x.ask.after, x.id); }
  }
});
test('the drawings are whole', () => {
  for (const x of TAKE) for (const a of [place(x.place, x.art), snap(x.place, x.art, x.shot), ...x.look.filter(o => o.icon).map(o => signPic(o.icon))]) { assert.doesNotMatch(a, /NaN|undefined|\[object/, x.id); assert.equal((a.match(/<g[ >]/g) || []).length, (a.match(/<\/g>/g) || []).length, x.id); }
  for (const q of MANNERS) { assert.ok(PLACE_NAMES.includes(q.cover[0])); assert.deepEqual(Object.keys(q.endings), LEVELS); walk([q.about], q.id); read(q.title, q.id); }
});
test('every word can be tapped', async () => {
  const { wordHelp } = await import('../client/quest-words.js'), { loadContent } = await import('../server/content.js'), c = loadContent('/nonexistent'), known = new Set(c.items.flatMap(i => (i.word ? [i.word, i.kana] : i.kind === 'grammar' ? i.title.split('・') : []))), missing = new Set();
  const lines = [...walk(TAKE, 'take'), ...Object.values(RULES).flatMap(r => [r.ja, r.full || r.ja])];
  for (const s of lines) for (const t of parseTokens(s)) if (!t.punct && !t.gloss && !known.has(t.lemma) && !known.has(t.surface) && !wordHelp(t.surface)) missing.add(t.surface + (t.lemma !== t.surface ? `(${t.lemma})` : ''));
  assert.equal([...missing].join(' '), '');
});
test('the game never asks for the real camera or photos', () => { const dir = new URL('../client/', import.meta.url); for (const f of readdirSync(dir).filter(f => /^manners.*\.js$/.test(f))) assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8'), /getUserMedia|mediaDevices|type: 'file'|capture/, f); });
