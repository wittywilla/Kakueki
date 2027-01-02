import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { BESIDE, GROUPS, LINES, STARTS, WHO, cardLines, englishFor, tidyCard } from '../client/food-lines.js';
import { FACTS, SOURCES, TOPICS, NOTICE } from '../client/food-facts.js';
import { LESSONS } from '../client/food-phrases.js';
import { LABELS } from '../client/food-labels.js';
import { DINNERS, WHY, tableCheck } from '../client/food-dinners.js';
import { CHECKS } from '../client/food-checks.js';
import { STORIES, VOICE } from '../client/food-stories.js';
import { FOOD, READ } from '../client/food-list.js';
import { dish, scene, DISHES, PLACE_NAMES } from '../client/food-art.js';
import { parseTokens, hasKanji, hasJapanese, plain } from '../client/text.js';
import { foodLines } from '../scripts/food-lines.js';
const LEVELS = ['NEW', 'N5', 'N4', 'N3', 'N2', 'N1'], dir = new URL('../client/', import.meta.url), file = f => readFileSync(new URL(f, dir), 'utf8');
// Every kanji has a reading, and no markup is left showing.
const read = (src, at) => { assert.ok(hasJapanese(src), `${at}: no Japanese in "${src}"`); for (const t of parseTokens(src)) { assert.ok(!/[[\]=|$]/.test(t.surface), `${at}: stray markup in ${t.surface}`); for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${at}: no reading for ${g.t} in ${src}`); else assert.match(g.r, /^[ぁ-んァ-ヶー]+$/, at); } };
const SKIP = new Set(['look', 'place', 'level', 'game', 'who', 'src', 'view', 'cook', 'size', 'art', 'id', 'name_', 'fact', 'no', 'tags', 'react', 'feel', 'mood', 'answer', 'links']);
// Finds every { en, ja } and [ja, en] pair, checks both halves, and gives back the Japanese.
function walk(x, at, out = []) {
  if (Array.isArray(x)) { if (x.length === 2 && x.every(y => typeof y === 'string') && hasJapanese(x[0])) { read(x[0], at); assert.match(x[1], /[A-Za-z]{2}|\d/, `${at}: needs English`); assert.ok(!hasJapanese(x[1]) || /[A-Za-z]{3}/.test(x[1]), at); out.push(x[0]); } else x.forEach((y, i) => walk(y, `${at}.${i}`, out)); }
  else if (x && typeof x === 'object') { if ('ja' in x || 'en' in x) { assert.ok(x.en && x.ja, `${at}: one language is missing`); read(x.ja, at); out.push(x.ja); } for (const [k, v] of Object.entries(x)) if (!['en', 'ja'].includes(k) && (!SKIP.has(k) || (v && typeof v === 'object' && 'ja' in v))) walk(v, `${at}.${k}`, out); }
  return out;
}
const DATA = { LESSONS: Object.values(LESSONS), LABELS, DINNERS, WHY: Object.values(WHY).map(([en, ja]) => ({ en, ja })), CHECKS, STORIES, FACTS: Object.values(FACTS), TOPICS, NOTICE, about: FOOD.map(q => q.about) };
const whole = (a, id) => { assert.doesNotMatch(a, /NaN|undefined|\[object/, id); assert.equal((a.match(/<g[ >]/g) || []).length, (a.match(/<\/g>/g) || []).length, id); };

test('every fact has a source with a secure address and the date it was read', () => {
  for (const [id, [name, url, on]] of Object.entries(SOURCES)) { assert.ok(name, id); assert.match(url, /^https:\/\/\S+$/, id); assert.match(on, /^20\d\d-\d\d-\d\d$/, id); assert.ok(new Date(on) <= new Date(), id); }
  const used = new Set(); for (const [id, f] of Object.entries(FACTS)) { assert.ok(f.src.length, id); for (const s of f.src) { assert.ok(SOURCES[s], `${id}: ${s}`); used.add(s); } }
  assert.deepEqual(Object.keys(SOURCES).filter(s => !used.has(s)), [], 'every source is used'); const shown = new Set(TOPICS.flatMap(t => t.facts.flatMap(([, ids]) => ids))); assert.deepEqual(Object.keys(FACTS).filter(f => !shown.has(f)), [], 'every fact is in the guide');
  for (const id of [...shown, ...LABELS.map(x => x.fact), ...DINNERS.map(x => x.fact), ...CHECKS.map(x => x.fact), ...STORIES.flatMap(s => s.steps.map(x => x.fact))].filter(Boolean)) assert.ok(FACTS[id], id);
});
test('everything is in both languages, and every kanji has a reading', () => { for (const [k, v] of Object.entries(DATA)) assert.ok(walk(v, k).length, k); for (const q of FOOD) { read(q.title, q.id); for (const e of Object.values(q.endings)) { read(READ[e[0]] || e[0], q.id); assert.equal(plain(READ[e[0]] || e[0]), e[0]); assert.match(e[3], /[a-z]/); } } });
test('every word in the activities can be tapped for its meaning', async () => {
  const { wordHelp } = await import('../client/quest-words.js'), { loadContent } = await import('../server/content.js'), c = loadContent('/nonexistent'), known = new Set(c.items.flatMap(i => (i.word ? [i.word, i.kana] : i.kind === 'grammar' ? i.title.split('・') : []))), missing = new Set();
  for (const s of walk(DATA, 'all')) for (const t of parseTokens(s)) if (!t.punct && !t.gloss && hasJapanese(t.surface) && !known.has(t.lemma) && !known.has(t.surface) && !wordHelp(t.surface) && !wordHelp(t.lemma)) missing.add(t.surface);
  assert.equal([...missing].join(' '), '');
});
test('nothing ever says a food, a dish or a shop is safe', () => {
  // "Safe" may only turn up where someone is told not to say it, can't promise it, or asks.
  const wrong = new Set([LABELS, STORIES].flatMap(function opts(x) { return x && typeof x === 'object' ? [...(Array.isArray(x.opts) ? x.opts.filter(o => !o.ok).flatMap(o => [o.is?.en, o.say?.[1]]) : []), ...Object.values(x).flatMap(opts)] : []; })); // an answer that's there to be put right
  const bad = []; (function look(x, at) { if (typeof x === 'string') { if (/\b(is|are|it's|they're|totally|completely|perfectly) safe\b/i.test(x) && !/\b(not|never|n't|can't|doesn't|whether|if|nobody|no one|says|say|said|promise|mean|think|sure|call)\b/i.test(x) && !wrong.has(x)) bad.push(`${at}: ${x}`); } else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) look(v, `${at}.${k}`); })(DATA, '');
  assert.deepEqual(bad, []); assert.match(NOTICE.en, /not medical or religious advice/); assert.match(NOTICE.en, /No native speaker/); assert.match(NOTICE.en, /never says a food, a dish or a shop is safe/);
});
test('the emergency lines use the agreed words, and say to call 119', () => {
  const ja = walk([DATA.STORIES, DATA.LESSONS, DATA.FACTS, DATA.LABELS], 'all').map(plain).join('\n'); for (const w of ['119番', 'アナフィラキシー', 'エピペン', '救急です']) assert.ok(ja.includes(w), w);
  for (const l of LEVELS) { const s = STORIES.find(x => x.game === 'f-help' && x.level === l); assert.ok(walk(s, l).map(plain).join().includes('119'), l); }
  const src = file('food.js'); assert.match(src, /q\.id === 'f-help' && h\('a\.btn\.wide', \{ href: '#\/food\/guide\/help'/); assert.match(src, /id === 'f-help' && h\('p\.fdreal'/, 'the page says not to use the app in a real emergency');
});
test('every level has its own version of every activity', () => {
  for (const l of LEVELS) {
    for (const p of ['mine', 'theirs', 'back']) { assert.ok(LESSONS[l][p].length >= 4, `${l} ${p}`); assert.ok(LESSONS[l].view[p], l); assert.equal(new Set(LESSONS[l][p].map(x => x.use.en)).size, LESSONS[l][p].length, `${l} ${p}: two lines mean the same`); }
    assert.equal(LABELS.filter(x => x.level === l).length, 2, l); assert.equal(DINNERS.filter(x => x.level === l).length, 1, l); const c = CHECKS.filter(x => x.level === l); assert.equal(c.length, 4, l); assert.ok(new Set(c.map(x => x.answer)).size >= 2, l); for (const x of c) assert.deepEqual(Object.keys(x.why).sort(), ['fits', 'more', 'no']);
    for (const g of ['f-kitchen', 'f-host', 'f-help']) assert.equal(STORIES.filter(s => s.game === g && s.level === l).length, 1, `${g} ${l}`);
  }
  for (const q of FOOD) { assert.deepEqual(Object.keys(q.endings), LEVELS); assert.ok(!q.play); assert.match(q.page, /^#\/food\/[a-z]+$/); }
});
test('every question has one answer that works, and a reason for each that does not', () => {
  const qs = []; (function look(x) { if (Array.isArray(x)) x.forEach(look); else if (x && typeof x === 'object') { if (x.q && x.opts) qs.push(x); Object.values(x).forEach(look); } })([LABELS, STORIES]); assert.ok(qs.length > 60);
  for (const x of qs) { assert.ok(x.opts.length >= 2, x.q.en); assert.equal(x.opts.filter(o => o.ok).length, 1, x.q.en); for (const o of x.opts) { assert.ok(o.say || o.is, x.q.en); assert.ok(o.ok || o.why, x.q.en); } }
  for (const x of LABELS) { assert.ok(x.words.some(w => w.stop), x.kind); for (const w of x.words) assert.ok(!w.stop || w.why, `${x.kind}: ${w.w[0]}`); }
});
test('every dinner can be made to work, and every clash is explained', () => {
  const combos = (a, n) => (n ? a.flatMap((x, i) => combos(a.slice(i + 1), n - 1).map(r => [x, ...r])) : [[]]);
  for (const d of DINNERS) { const all = combos(d.dishes.map(x => x.id), d.size).map(ids => tableCheck(d, ids)), good = all.filter(r => r.shared && r.guests.every(q => !q.clash.length && q.can >= d.each)); assert.ok(good.length, d.level); assert.ok(good.length < all.length, `${d.level}: nothing to think about`); for (const r of all) for (const q of r.guests) for (const c of q.clash) assert.ok(c.why?.en && c.why?.ja, d.level); }
});
test('the drawings are whole', () => {
  for (const d of DISHES) whole(dish(d), d); const places = new Set(PLACE_NAMES);
  for (const [place, o] of [...[...DINNERS, ...CHECKS, ...STORIES].map(x => [x.place, x.look || { who: x.guests.map(q => q.look), dishes: x.dishes.map(y => y.art) }]), ...Object.values(LESSONS).flatMap(l => Object.values(l.view)), ...STORIES.flatMap(s => s.steps.filter(x => x.view).map(x => x.view))]) { assert.ok(places.has(place), place); for (const d of o?.dishes || []) assert.ok(DISHES.includes(d), d); whole(scene(place, o), place); }
  for (const x of LABELS) assert.ok(DISHES.includes(x.art), x.art);
});
test('everyone who speaks has a voice, and the lister finds their lines', () => { const voices = new Map(); foodLines((s, w) => { read(s, 'spoken'); voices.set(w || 'n', (voices.get(w || 'n') || 0) + 1); }); assert.ok([...voices.values()].reduce((a, b) => a + b) > 200); for (const v of Object.values(VOICE)) assert.match(v, /^[A-Z]$/); });

// ---- The food card ----
test('every sentence on the card is whole, has its readings and says something of its own', () => {
  assert.equal(new Set(LINES.map(l => l.id)).size, LINES.length); assert.equal(new Set(LINES.map(l => plain(l.line[0]))).size, LINES.length); const groups = new Set(GROUPS.map(g => g[0]));
  for (const l of LINES) { assert.ok(groups.has(l.group), l.id); read(l.line[0], l.id); read(l.name[0], l.id); if (l.note) { assert.ok(l.note[0]); read(l.note[1], l.id); } assert.match(plain(l.line[0]), /。$/, l.id); assert.match(l.line[1], /^[A-Z].*[.?]$/, l.id); assert.ok(l.name[1], l.id); for (const o of [...(l.gone || []), l.with].filter(Boolean)) assert.ok(LINES.some(x => x.id === o), `${l.id}: ${o}`); }
  for (const [id, , , ids] of STARTS) { assert.ok(ids.every(i => LINES.some(l => l.id === i)), id); assert.deepEqual(cardLines(ids).map(l => l.id).sort(), [...ids].sort(), `${id}: nothing it ticks is dropped`); } for (const w of Object.values(WHO)) { read(w[0], 'who'); read(w[2], 'who'); }
});
test('the English under a card for someone else is never about the person holding it', () => {
  for (const l of LINES) { if (l.who === 'me') continue; const en = englishFor(l.line[1], 'child'); assert.doesNotMatch(en.replace(/\btell me\b/g, ''), /\b(I|I'm|I'll|my|me|myself|we)\b/i, en); assert.match(en, /^[A-Z]/); assert.doesNotMatch(en, /they (am|is|has|doesn't|wasn't)\b/i, en); assert.doesNotMatch(en, /[.?!] they/, en); assert.equal(englishFor(l.line[1]), l.line[1]); }
});
test('every possible food card: nothing invented, nothing doubled, no two lines that contradict each other', () => {
  const text = new Set(LINES.map(l => l.line)), ids = LINES.map(l => l.id), BY = new Map(LINES.map(l => [l.id, l])), SAID = new Map(LINES.map(l => [l.id, plain(l.line[0])])), NAME = new Map(LINES.map(l => [l.id, plain(l.name[0])])); let n = 0;
  const yes = (ok, why) => { if (!ok) assert.fail(why()); }; // the reason is only put together when something is wrong, as this runs tens of thousands of times
  const check = (picks, who) => { n++; const out = cardLines(picks, who), had = new Set(picks), seen = new Set(out.map(l => l.id)), no = new Set(out.flatMap(l => l.no || [])), at = () => `${who}: ${picks}`, allergic = out.some(l => l.group === 'allergy'); yes(seen.size === out.length, at);
    for (const l of out) yes(had.has(l.id) && text.has(l.line) && !(l.yes || []).some(x => no.has(x)) && (!l.who || l.who === who) && (!l.with || seen.has(l.with)) && (!l.needs || allergic) && !(l.gone || []).some(g => seen.has(g)), () => `${l.id} on ${at()}`);
    // An allergy is never lost: it has its own line, or an allergy line on the card says its name.
    for (const p of picks) if (p.startsWith('a-') && !seen.has(p)) yes(out.some(l => l.group === 'allergy' && SAID.get(l.id).includes(NAME.get(p))), () => `${p} went missing from ${at()}`); };
  // The rules only ever look at pairs of lines, so every pair (beside an allergy and without one) covers every card. Every single, all at once and 20,000 random ones on top.
  for (const who of Object.keys(WHO)) { for (let i = 0; i < ids.length; i++) { check([ids[i]], who); for (let j = i + 1; j < ids.length; j++) { check([ids[i], ids[j]], who); check([ids[i], ids[j], 'a-egg'], who); } } check(ids, who); for (const s of STARTS) for (const t of STARTS) check([...new Set([...s[3], ...t[3]])], who);
    // Every quick start with every allergy, and with every two allergies.
    const all = ids.filter(i => i.startsWith('a-')); for (const s of STARTS) for (let i = 0; i < all.length; i++) for (let j = i; j < all.length; j++) check([...new Set([...s[3], all[i], all[j]])], who); }
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; for (let i = 0; i < 20000; i++) { const p = rnd(); check(ids.filter(() => rnd() < p), Object.keys(WHO)[i % 3]); } assert.ok(n > 25000); assert.ok(BY.size);
});
test('a wider allergy line replaces a single one only where its sentence names it', () => {
  const line = id => LINES.find(l => l.id === id), on = picks => cardLines(picks).map(l => l.id), nuts = ['walnut', 'cashew', 'almond', 'pistachio', 'macadamia'];
  for (const l of LINES) for (const c of l.covers || []) { const one = line('a-' + c); assert.ok(one, c); assert.ok(plain(l.line[0]).includes(plain(one.name[0])), `${l.id} doesn't say ${c}`); assert.ok(l.line[1].toLowerCase().includes(c), `${l.id} in English doesn't say ${c}`); }
  assert.deepEqual(line('a-nuts').covers, nuts); for (const n of nuts) { assert.deepEqual(on(['a-nuts', 'a-' + n]), ['a-nuts']); assert.deepEqual(on(['a-' + n]), ['a-' + n]); assert.match(plain(line('a-' + n).name[0] + line('a-' + n).line[0]), /アレルギー/); }
  // These aren't named by the wider line, so each keeps its own. Peanuts aren't tree nuts.
  for (const [wide, ones] of [['a-nuts', ['a-peanut']], ['a-fish', ['a-salmon', 'a-mackerel', 'a-roe']], ['a-shellfish', ['a-abalone', 'a-shrimp', 'a-crab', 'a-squid', 'a-octopus']]]) for (const o of ones) assert.deepEqual(on([wide, o]).sort(), [wide, o].sort());
});
test('shellfish says which ones, and warns about the boxes it leaves out', () => {
  const l = LINES.find(x => x.id === 'a-shellfish'); for (const w of ['あさり', 'かき', 'ほたて']) assert.ok(plain(l.line[0]).includes(w) && plain(l.name[0]).includes(w), w);
  for (const [en, id] of [['shrimp', 'a-shrimp'], ['crab', 'a-crab'], ['squid', 'a-squid'], ['octopus', 'a-octopus']]) { assert.ok(l.note[0].includes(en)); assert.ok(plain(l.note[1]).includes(plain(LINES.find(x => x.id === id).name[0]))); } assert.match(file('food-card.js'), /l\.note &&/);
});
test('what goes with an allergy is offered beside it and never ticked for anyone', () => {
  for (const id of BESIDE) { assert.ok(LINES.some(l => l.id === id), id); assert.ok(!cardLines(['a-egg']).some(l => l.id === id)); assert.ok(cardLines(['a-egg', id]).some(l => l.id === id)); } assert.deepEqual(tidyCard({ picks: ['a-egg'] }).picks, ['a-egg']);
});
test('a dish that suits somebody for a reason you could miss says the reason', () => {
  for (const d of DINNERS) for (const g of d.guests) for (const [id, why] of Object.entries(g.fits || {})) { const x = d.dishes.find(k => k.id === id); assert.ok(x && why.en && why.ja); assert.ok(!x.tags.some(k => g.no.includes(k)), id); }
  const noa = DINNERS.at(-1).guests[0]; assert.deepEqual(Object.keys(noa.fits), ['bento', 'whole']); assert.match(noa.fits.bento.en, /sealed, with a kosher certification/);
});
test('a damaged or unknown saved card is put right, never shown', () => { for (const x of [null, 5, 'x', [], {}, { picks: 'a-egg' }, { picks: ['nope', '__proto__', 3, null] }, { who: '__proto__' }, { who: 'constructor', picks: ['a-egg', 'a-egg'] }]) { const c = tidyCard(x); assert.ok(Object.hasOwn(WHO, c.who)); assert.ok(c.picks.every(i => LINES.some(l => l.id === i))); assert.equal(new Set(c.picks).size, c.picks.length); } });
test('the card never leaves the device by itself', () => {
  const src = file('food-card.js'), code = src.replace(/^\s*\/\/.*$/gm, ''); assert.deepEqual([...code.matchAll(/^import .* from '(.*)';/gm)].map(m => m[1]).sort(), ['./core.js', './food-lines.js', './text.js']); assert.match(code, /^import \{ h, fill, S, toast \} from '\.\/core\.js';$/m, 'nothing from core.js that talks to the server, speaks or logs');
  assert.doesNotMatch(code.replace(/URL\.(create|revoke)ObjectURL/g, ''), /\bfetch\b|XMLHttp|sendBeacon|WebSocket|\bapi\(|saveSettings|S\.data|location\b|history\.|postMessage\((?!\{ name, text \}\))|\bspeak\(|console\.|new URL|https?:/);
  assert.match(code, /h\('section\.fdcardwrap', \{[^}]*'data-private': true/); assert.match(code, /picks = h\('div', \{ 'data-private': true \}\)/); assert.equal([...code.matchAll(/h\('dialog\./g)].length, [...code.matchAll(/h\('dialog\.\w+', \{ 'data-private': true/g)].length);
  for (const f of readdirSync(dir).filter(f => f.endsWith('.js') && f !== 'food-card.js')) assert.ok(!file(f).includes('kk-food-card'), `${f} reads the card`);
});
test('the saved card opens anywhere, loads nothing and says it has not been checked', async () => {
  const kit = await import('./lesson-kit.js').catch(() => null); assert.ok(kit); const { cardFile } = await import('../client/food-card.js');
  for (const who of Object.keys(WHO)) { const html = cardFile({ who, picks: LINES.map(l => l.id), en: true }); assert.doesNotMatch(html, /<script|src=|href=|url\(|https?:/); assert.match(html, /^<!DOCTYPE html><html lang="ja">/); assert.match(html, /No native speaker/); assert.ok(html.includes('<ruby>')); } assert.doesNotMatch(cardFile({ picks: ['a-egg'], en: false }), /allergic/);
});
test('the card page says what it cannot promise', () => { const s = file('food-card.js'); for (const w of ['No native speaker has checked this card', 'have a professional translation as well', 'A card can\\\'t make a meal safe', 'never sends it']) assert.ok(s.includes(w), w); });
test('every food file is kept for offline use', () => { const sw = file('sw.js'); for (const f of readdirSync(dir).filter(f => /^food/.test(f))) assert.ok(sw.includes(`'/${f}'`), f); });
test('the link to the 119 call only shows where that quest exists, and uses the page\'s own language', () => {
  const code = readFileSync(new URL('../client/food.js', import.meta.url), 'utf8');
  assert.match(code, /const callLink = t => QUESTS\.some\(q => q\.id === 'v-emergency'\) && /); assert.equal(code.match(/&& callLink\(t\)/g).length, 2);
});
