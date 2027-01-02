import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { RULES, KINDS, LAWYER } from '../client/manners-rules.js';
import { TAKE } from '../client/manners-take.js';
import { SIGNS } from '../client/manners-sign.js';
import { POSTS } from '../client/manners-post.js';
import { TALKS } from '../client/manners-talk.js';
import { DAILY } from '../client/manners-daily.js';
import { QUOTED, RUN } from '../client/manners-en.js';
import { HELP } from '../client/manners-help.js';
import { MANNERS } from '../client/manners-list.js';
import { place, snap, signPic, PLACE_NAMES } from '../client/manners-art.js';
import { parseTokens, hasKanji, hasJapanese } from '../client/text.js';
const LEVELS = ['NEW', 'N5', 'N4', 'N3', 'N2', 'N1'];
// Every pair has both languages, and every kanji has a reading. Gives back all the Japanese it finds.
const read = (src, at) => { assert.ok(hasJapanese(src), `${at}: no Japanese`); for (const t of parseTokens(src)) { assert.ok(!/[[\]=|]/.test(t.surface), `${at}: stray markup in ${t.surface}`); for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${at}: no reading for ${g.t}`); } };
// Japanese quoted in the English needs readings too.
const english = (s, at) => { for (const r of s.split(RUN).filter(x => RUN.test(x) && hasKanji(x))) assert.ok(QUOTED[r], `${at}: no reading for "${r}" in the English`); };
function walk(x, at, out = []) {
  if (Array.isArray(x)) { if (x.length === 2 && x.every(y => typeof y === 'string')) { read(x[0], at); assert.match(x[1], /[A-Za-z]{2}|^[\d, ]+$/, `${at}: needs English`); english(x[1], at); out.push(x[0]); } else x.forEach((y, i) => walk(y, `${at}.${i}`, out)); }
  else if (x && typeof x === 'object') { if ('ja' in x || 'en' in x) { assert.ok(x.en && x.ja, `${at}: one language is missing`); english(x.en, at); read(x.ja, at); out.push(x.ja); } for (const [k, v] of Object.entries(x)) if (!['en', 'ja', 'art', 'shot', 'at', 'src', 'pic', 'box', 'more', 'no_'].includes(k)) walk(v, `${at}.${k}`, out); }
  return out;
}
test('every rule has a kind, a source and the date it was checked', () => {
  for (const [id, r] of Object.entries(RULES)) { assert.ok(KINDS[r.kind], id); assert.match(r.on, /^20\d\d-\d\d-\d\d$/, id); assert.ok(new Date(r.on) <= new Date(), id); assert.ok(hasJapanese(r.src[0]), id); assert.match(r.src[1], /^https:\/\/[^\s]+$/, id); assert.ok(r.en && r.ja, id); read(r.ja, id); if (r.full) read(r.full, id); }
  for (const id of ['ontrack', 'tellstaff', 'police']) assert.equal(RULES[id].kind, 'safety', `${id} is about staying safe, not manners or a house rule`);
  // Somebody on the track: the button comes first, and nobody climbs down.
  const track = DAILY['m-calm'].find(x => x.id === 'cm-n52'), yes = track.opts.find(o => o.ok); assert.match(yes.t[1], /^Press the emergency stop button/); assert.match(track.why.en, /Never climb down/); assert.ok(track.pic[1].track && track.pic[1].button, 'the person on the track and the button are in the picture');
  walk([LAWYER], 'notice'); walk(Object.values(KINDS).map(k => ({ en: k.about, ja: k.aboutJa })), 'kinds');
});
test('nothing that could not be confirmed is taught', () => { const all = JSON.stringify([RULES, TAKE, SIGNS, POSTS, TALKS, DAILY]); for (const no of ['10,000', '一万円', '1万円']) assert.ok(!all.includes(no), no); });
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
const whole = (a, id) => { assert.doesNotMatch(a, /NaN|undefined|\[object/, id); assert.equal((a.match(/<g[ >]/g) || []).length, (a.match(/<\/g>/g) || []).length, id); };
test('signs and everyday manners: every level has its own questions, one right answer, and a reason for every other', () => {
  const games = { sign: SIGNS, ...DAILY }, all = Object.values(games).flat(); assert.equal(new Set(all.map(x => x.id)).size, all.length); assert.equal(new Set(all.map(x => (x.goal || x.sign)?.en || x.sign[0])).size, all.length, 'no situation is used twice'); assert.ok(Object.keys(DAILY).length >= 6);
  for (const [id, list] of Object.entries(games)) for (const l of LEVELS) assert.equal(list.filter(x => x.level === l).length, id === 'sign' ? 4 : 2, `${id} ${l}`);
  for (const x of all) { walk(x, x.id); assert.ok(RULES[x.rule], x.id); assert.ok(x.why && (x.goal || x.q), x.id); assert.equal(x.opts.length, 3, x.id); assert.equal(x.opts.filter(o => o.ok).length, 1, x.id); for (const o of x.opts) assert.ok(o.ok || o.note, x.id); assert.ok(x.alt || x.pic[0] === 'wall', x.id); whole(place(...x.pic), x.id); }
});
test('Before you post: a different photo at every level, and everything in it can be dealt with', () => {
  assert.deepEqual(POSTS.map(x => x.level), LEVELS); assert.equal(new Set(POSTS.map(x => x.pic[0])).size, 6); assert.ok(POSTS.some(x => !x.post), 'sometimes the answer is not to post');
  for (const x of POSTS) { walk(x, x.id); assert.ok(RULES[x.rule]); whole(place(x.pic[0], { ...x.pic[1], hide: x.items.filter(i => i.box).flatMap(i => [i.box, ...(i.more || [])]) }), x.id);
    for (const i of x.items) { assert.ok(['leave', 'hide', 'ask'].includes(i.do) && i.why && i.no, x.id); assert.deepEqual(Object.keys(i.no).sort(), ['ask', 'hide', 'leave'].filter(a => a !== i.do), `${x.id} ${i.name.en}: a hint for each choice that doesn't fit`); assert.notEqual(i.no[Object.keys(i.no)[0]].en, i.no[Object.keys(i.no)[1]].en, x.id); if (i.do === 'hide' || i.do === 'ask' && !i.yes) assert.ok(i.box, x.id); if (i.do === 'ask') assert.ok(i.say && i.reply, x.id);
      assert.ok(i.at[0] >= 32 && i.at[0] <= 448 && i.at[1] >= 30 && i.at[1] <= 270, `${x.id} ${i.name.en}`); for (const j of x.items) if (i !== j) assert.ok(Math.hypot(i.at[0] - j.at[0], i.at[1] - j.at[1]) >= 68, `${x.id}: ${i.name.en} and ${j.name.en} are too close to press`);
      for (const [a, b, c, d] of i.box ? [i.box, ...(i.more || [])] : []) assert.ok(a >= 0 && b >= 0 && a + c <= 480 && b + d <= 300, x.id); } }
});
test('Ask politely: a different conversation at every level, and sometimes the answer is no', () => {
  assert.deepEqual(TALKS.map(x => x.level), LEVELS); for (const x of TALKS) { walk(x, x.id); assert.ok(RULES[x.rule] && x.end); whole(place(...x.pic), x.id); assert.ok(x.turns.length >= 3); for (const u of x.turns) { assert.equal(u.options.filter(o => o.ok).length, 1, x.id); assert.ok(u.options.length >= 2 && u.back, x.id); for (const o of u.options) assert.ok(o.ok || o.note, x.id); } }
});
test('the help page has the numbers, and a source for them', () => { const nos = HELP.parts.flatMap(p => p.calls || []).map(c => c.no); assert.deepEqual(nos, ['110', '#8103', '#8891', '#9110', '0570-003-110', '0570-090-911']); for (const [n, u] of HELP.src) { assert.ok(hasJapanese(n)); assert.match(u, /^https:\/\/[^/]+\.go\.jp\//); } walk([HELP.first, HELP.note, HELP.parts.map(p => [p.title, p.list || [], (p.calls || []).map(c => [c.name, c.about])])], 'help'); });
test('every manners file is kept for offline use', () => { const sw = readFileSync(new URL('../client/sw.js', import.meta.url), 'utf8'); for (const f of readdirSync(new URL('../client/', import.meta.url)).filter(f => /^manners/.test(f))) assert.ok(sw.includes(`'/${f}'`), f); });
test('every word can be tapped', async () => {
  const { wordHelp } = await import('../client/quest-words.js'), { loadContent } = await import('../server/content.js'), c = loadContent('/nonexistent'), known = new Set(c.items.flatMap(i => (i.word ? [i.word, i.kana] : i.kind === 'grammar' ? i.title.split('・') : []))), missing = new Set();
  const lines = [...walk([TAKE, SIGNS, POSTS, TALKS, Object.values(DAILY), HELP.first, HELP.parts.map(p => [p.title, p.list || [], (p.calls || []).map(c => [c.name, c.about])]), HELP.note], 'all'), ...Object.values(RULES).flatMap(r => [r.ja, r.full || r.ja])];
  for (const s of lines) for (const t of parseTokens(s)) if (!t.punct && !t.gloss && !known.has(t.lemma) && !known.has(t.surface) && !wordHelp(t.surface)) missing.add(t.surface + (t.lemma !== t.surface ? `(${t.lemma})` : ''));
  assert.equal([...missing].join(' '), '');
});
test('the game never asks for the real camera or photos', () => { const dir = new URL('../client/', import.meta.url); for (const f of readdirSync(dir).filter(f => /^manners.*\.js$/.test(f))) assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8'), /getUserMedia|mediaDevices|type: 'file'|capture/, f); });
test('every help line can be dialed, # and all', async () => {
  const { HELP, telLink } = await import('../client/manners-help.js'), calls = HELP.parts.flatMap(p => p.calls || []); assert.equal(calls.length, 6);
  for (const c of calls) { const u = new URL(telLink(c.no)); assert.equal(u.hash, '', c.no); assert.equal(decodeURIComponent(u.pathname), c.no); }
});
test('the gift game covers work, a host family, handing over, returning and what some people avoid, and calls only real laws law', async () => {
  const mine = DAILY['m-gift'], rules = new Set(mine.map(x => x.rule)); for (const r of ['omiyage', 'handing', 'gifts', 'again', 'return', 'avoid', 'meat', 'hospitalgift']) assert.ok(rules.has(r), r);
  assert.deepEqual(['omiyage', 'handing', 'again', 'return', 'avoid', 'hospitalgift', 'meat', 'officialgift'].filter(r => RULES[r].kind === 'law'), ['meat', 'officialgift']);
  for (const r of ['omiyage', 'handing', 'again', 'return', 'avoid']) assert.match(RULES[r].en, /many people|some people|often/i, `${r}: customs differ, so it can't say everyone`);
});
