import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.Audio ??= class {}; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: true, addEventListener() {} }); globalThis.location ??= { hash: '' }; globalThis.Node ??= class {};
globalThis.ResizeObserver ??= class { observe() {} };
// Just enough of a page for the games to be played without a browser.
const el = () => new Proxy(Object.assign(Object.create(Node.prototype), { style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, replace() {} }, dataset: {} }), { get: (o, k) => (k in o ? o[k] : k === 'querySelectorAll' ? () => [] : k === 'querySelector' ? () => null : () => el()), set: (o, k, v) => ((o[k] = v), true) });
globalThis.document ??= { createElement: el, createElementNS: el, createTextNode: el, addEventListener() {}, getElementById: () => null, documentElement: { dataset: {}, style: { setProperty() {} } }, querySelector: () => null, querySelectorAll: () => [] };
const { parseTokens, plain, hasKanji, hasJapanese } = await import('../client/text.js');
const { OUTINGS } = await import('../client/outing-list.js'), { LEVELS, PEOPLE, tell } = await import('../client/outing-talk.js'), { RULES, CARE, NATIVE } = await import('../client/outing-rules.js');
const { GAMES, STORIES } = await import('../client/outing-games.js'), { SONGS, SINGABLE } = await import('../client/karaoke-songs.js'), { notes, beats, sung, gaps } = await import('../client/karaoke-tune.js');
const { TROUBLES, GUIDE_NOTE, GUIDE_SOURCES, GUIDE_HELP, GUIDE_ON, GUIDE_URGENT, GUIDE_FIRST, GUIDE_SHORT } = await import('../client/drug-guide-data.js'), { looks } = await import('../client/drug-looks.js'), { AISLES, GOODS, LISTS, aisleOf } = await import('../client/drug-goods.js'), { THINGS, SIGNS } = await import('../client/outing-art.js');
const seen = new Map(), read = (src, at, tap) => { assert.ok(src && typeof src === 'string', `${at}: nothing to read`); if (tap) seen.set(src, at); for (const t of parseTokens(src)) { assert.ok(!/[[\]|]/.test(t.surface), `${at}: stray markup in ${t.surface}`); for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${at}: no reading for ${g.t} in ${plain(src)}`); } };
const pair = (x, at, en = true, tap = false) => { read(x[0], at, tap); if (en) assert.ok(x[1], `${at}: no English for ${plain(x[0])}`); };
// Plays a story by choosing at random. Every answer is checked, whether or not it's chosen.
const player = (at, lv, rnd = Math.random) => { const k = { lv, ja: false, slips: 0, g: {}, async pay(n) { assert.ok(Number.isInteger(n) && n > 0); }, sfx() {}, ring() {}, ambience() {}, scenePlay() {}, show() {}, live: async v => v, J: () => el(), t: () => el(), s: x => (Array.isArray(x) ? x[1] : x), tr: () => el(), slip() { this.slips++; },
  scene(n) { assert.ok(['lobby', 'calling', 'room', 'drinks', 'street', 'aisles', 'till', 'pharmacy'].includes(n), `${at}: ${n}`); }, async say(who, ja, en) { assert.ok(PEOPLE[who], `${at}: who is ${who}?`); pair([ja, en], at, true, true); }, async tellAbout(x, mood, rule) { pair(x, at); if (rule) assert.ok(RULES[rule], `${at}: ${rule}`); },
  async ask(prompt, opts) { pair(prompt, at, !k.ja); assert.ok(opts.length > 1 && opts.some(o => o.tone !== 'oops'), at); assert.equal(new Set(opts.map(o => plain(o.ja))).size, opts.length, `${at}: the same answer twice`); for (const o of opts) { if (hasJapanese(o.ja)) read(o.ja, at); assert.ok(o.note?.[0] && o.note[1], `${at}: ${o.ja} isn't explained`); read(o.note[0], at); if (o.reply) { assert.ok(PEOPLE[o.reply[0]]); pair(o.reply.slice(1), at, true, true); } } for (;;) { const o = opts[rnd() * opts.length | 0]; if (o.tone !== 'oops') return o; k.slips++; } },
  async read({ prompt, title, rows, answer, good, wrong }) { pair(prompt, at); pair(title, at); rows.forEach(r => pair(r, at)); assert.ok(rows[answer] && good, at); pair(good, at); if (wrong) pair(wrong, at); }, async number({ prompt, answer, others, good }) { pair(prompt, at); if (good) pair(good, at); assert.ok(Number.isInteger(answer) && others.length && !others.includes(answer), at); } }; return k; };
const steps = function* (list) { for (const s of list) { yield s; if (s[0] === 'if') yield* steps(s[2]); } };

test('every story has a version for each level, and every ending can be reached', async () => {
  for (const q of OUTINGS) assert.ok(GAMES[q.id], q.id);
  for (const [id, by] of Object.entries(STORIES)) { const q = OUTINGS.find(x => x.id === id), got = new Set(); assert.deepEqual(Object.keys(by).sort(), [...LEVELS].sort(), id); assert.equal(new Set(LEVELS.map(l => JSON.stringify(by[l]))).size, 6, `${id}: two levels are the same`);
    for (const lv of LEVELS) for (let i = 0; i < 60; i++) { const e = await tell(player(`${id} ${lv}`, lv), by[lv]); assert.ok(q.endings[e], `${id} ${lv} ended with ${e}`); got.add(e); } assert.deepEqual([...got].sort(), Object.keys(q.endings).sort(), id); }
});
test('titles, goods, rules and notices have readings, English, sources and a date', async () => {
  for (const q of OUTINGS) { read(q.title, q.id); pair([q.about.ja, q.about.en], q.id); for (const [k, e] of Object.entries(q.endings)) { read(e[0], `${q.id} ${k}`); assert.ok(e[1] && e[3]); } }
  for (const [id, r] of Object.entries(RULES)) { pair([r.ja, r.en], id); assert.match(r.src[1], /^https:\/\//, id); assert.ok(r.src[0]); assert.match(r.on, /^20\d\d-\d\d-\d\d$/); } for (const x of [CARE, NATIVE, GUIDE_NOTE]) pair([x.ja, x.en], 'notice'); assert.match(CARE.en, /not medical advice/); assert.match(GUIDE_NOTE.en, /not medical advice/);
  const { askStaff, atTill } = await import('../client/drug-shelf-talk.js'); for (const lv of LEVELS) { for (const x of LISTS[lv]) await tell(player(`y-shelf ${lv}`, lv), askStaff(lv, x, aisleOf(x.id))); await tell(player(`y-shelf ${lv}`, lv), atTill(lv)); }
  for (const a of Object.values(AISLES)) pair([a.ja, a.en], 'aisle'); for (const g of Object.values(GOODS)) { pair([g.ja, g.en], g.id); assert.ok(THINGS.includes(g.pic) && aisleOf(g.id), g.id); } for (const l of LEVELS) for (const x of LISTS[l]) { assert.ok(GOODS[x.id], x.id); pair([x.ja, x.en], l, true, true); }
});
test('medicine in the stories is made up, and the guide gives names without amounts or advice', () => {
  const real = TROUBLES.flatMap(x => x.names.map(n => plain(n[0]).replace(/\s/g, '').slice(0, 5))), told = JSON.stringify([STORIES['y-label'], STORIES['y-ask'], STORIES['y-slip'], STORIES['y-which'], Object.values(GOODS), LISTS]); for (const n of real) assert.ok(!told.includes(n), `${n} is real, and it's in a story`);
  for (const lv of LEVELS) for (const s of steps(STORIES['y-label'][lv])) if (s[0] === 'read') assert.ok(s[1].stamp && /しっぽ/.test(plain(s[1].title[0])), lv);
  assert.ok(TROUBLES.length >= 12); for (const id of ['head', 'flu', 'tummy', 'foot', 'period']) assert.ok(TROUBLES.some(x => x.id === id), id);
  for (const x of TROUBLES) { for (const p of [x.title, x.say, ...x.signs, ...x.names, ...x.care, x.doctor]) pair(p, x.id); assert.ok(x.care.length && x.doctor && x.src.length, x.id); for (const k of x.src) assert.match(GUIDE_SOURCES[k][1], /^https:\/\//); assert.ok(!/\d+ ?(mg|ml|tablets?|錠|ミリ)/i.test(JSON.stringify(x)), `${x.id} gives an amount`); assert.ok(!/you should take|best for/i.test(JSON.stringify(x)), x.id); }
  for (const x of [GUIDE_URGENT, GUIDE_FIRST]) { pair(x.title, 'guide'); x.list.forEach(r => pair(r, 'guide')); } pair(GUIDE_SHORT, 'guide'); assert.match(GUIDE_SHORT[1], /^Not medical advice/); for (const w of ['child', 'pregnant', 'breastfeeding', 'allergic', 'illness', 'other medicine']) assert.ok(GUIDE_FIRST.list.some(r => r[1].includes(w)), w);
  for (const x of TROUBLES) for (const n of x.names) if (/acetaminophen|paracetamol/i.test(n[1])) assert.match(n[1], /acetaminophen.*paracetamol/i, x.id);
  assert.match(GUIDE_ON, /^20/); for (const x of GUIDE_HELP) { pair(x, 'help'); assert.match(x[3], /^https:\/\//); }
});
test('the shelf drawings match the aisles, and every packet keeps its kind apart from its name', () => {
  assert.deepEqual(SIGNS.map(x => x[0]), Object.keys(AISLES)); Object.values(AISLES).forEach((a, i) => { const pics = SIGNS[i][3]; assert.equal(a.n, i + 1); assert.equal(SIGNS[i][2].join(''), plain(a.ja).replace(/\s/g, '')); assert.deepEqual([...new Set(a.goods.map(g => GOODS[g].pic))].filter(p => !pics.includes(p)), [], a.id); });
  for (const g of Object.values(GOODS)) { read(g.name, g.id); if (g.kind) { read(g.kind, g.id); assert.ok(plain(g.ja).includes('（'), g.id); } }
});
test('the guide\'s practice has one right answer, and none of it is English in Japanese only', async () => {
  for (const lv of LEVELS) for (let i = 0; i < 40; i++) for (const ja of [false, true]) { const k = player(`y-look ${lv}`, lv); k.ja = ja; for (const q of looks(lv, ja)) { assert.equal(q.opts.filter(o => o.tone === 'good').length, 1); assert.equal(q.opts.length, 3); if (ja) q.opts.forEach(o => assert.ok(hasJapanese(o.ja), o.ja)); await k.ask(q.prompt, q.opts); } }
});
test('songs are short, have a note for every sound, and a missing word that fits', async () => {
  assert.equal(new Set(SINGABLE.map(x => x.level)).size, 6); for (const x of SONGS) { read(x.title, x.id); assert.ok(x.en); }
  for (const x of SINGABLE) { assert.ok(OUTINGS.find(q => q.id === 'k-sing').endings[x.id], x.id); for (const [ja, en, tune] of x.lines) { pair([ja, en], x.id); assert.equal(notes(tune).length, sung(ja).reduce((n, w) => n + w.n, 0), plain(ja)); assert.ok(notes(tune).every(([n, l]) => Number.isInteger(n) && l >= 1)); } for (let i = 0; i < 20; i++) for (const q of gaps(x)) { assert.ok(q.shown.includes('◯◯'), x.id); await player(x.id, x.level).ask(['◯', 'x'], q.opts); assert.equal(q.opts.length, 3); } }
  assert.deepEqual(beats('きゃっとー'), ['きゃ', 'っ', 'と', 'ー']);
});
test('nothing listens, nothing about medicine is kept, and every file is there offline', () => {
  const dir = new URL('../client/', import.meta.url), mine = readdirSync(dir).filter(f => /^(karaoke|drug|outing|story-card)/.test(f)), shell = readFileSync(new URL('sw.js', dir), 'utf8');
  for (const f of mine) { const s = readFileSync(new URL(f, dir), 'utf8'); assert.ok(shell.includes(`'/${f}'`), `${f} isn't kept for offline use`); assert.ok(!/getUserMedia|MediaRecorder|SpeechRecognition/.test(s), f); if (/^drug/.test(f)) assert.ok(!/localStorage|api\(|indexedDB/.test(s), f); }
});
test('every word at the karaoke place and the drugstore can be tapped', async () => {
  const { wordHelp } = await import('../client/quest-words.js'), { loadContent } = await import('../server/content.js'), c = loadContent('/nonexistent'), known = new Set(c.items.flatMap(i => (i.word ? [i.word] : i.kind === 'grammar' ? i.title.split('・') : [])));
  const { REQUESTS } = await import('../client/karaoke-requests.js'), { THANKS } = await import('../client/karaoke-game.js'), { j } = await import('../client/outing-talk.js'); for (const l of Object.values(REQUESTS)) for (const x of l) pair([x.ja, x.en], 'remote', true, true); for (const x of THANKS) pair([j(x[0]), x[1]], 'thanks', true, true);
  const missing = new Map(); for (const [src, at] of seen) for (const t of parseTokens(src)) if (!t.punct && hasJapanese(t.surface) && !known.has(t.surface) && !known.has(t.lemma) && !t.gloss && !wordHelp(t.surface)) missing.set(t.surface, at + ': ' + plain(src));
  if (process.env.MISSING) (await import('node:fs')).writeFileSync(process.env.MISSING, [...missing].map(x => x.join('\t')).join('\n')); assert.equal(missing.size, 0, `${missing.size} words have no meaning: ${[...missing.keys()].slice(0, 60).join(' ')}`);
});
test('the cautions that matter most are on the medicine they belong to, in Japanese too', () => {
  const care = id => JSON.stringify(TROUBLES.find(x => x.id === id).care);
  for (const id of ['cold', 'throat', 'allergy', 'loose', 'motion']) assert.match(care(id), /運転\[うんてん\]しません/, id);
  assert.match(care('throat'), /十二歳.*ジヒドロコデイン/); assert.match(care('loose'), /十五歳.*ロペラミド/); assert.match(care('motion'), /緑内障/);
  for (const x of TROUBLES) assert.equal(/doctor|hospital|clinic|orthopedics/i.test(x.doctor[1]), /医者|病院|皮膚科|眼科|整形外科/.test(x.doctor[0]), `${x.id}: only one language says to see a doctor`);
});
test('in Japanese only, what you are told never hands you the answer', () => {
  const bare = s => plain(s).replace(/[\s。、！？]/g, '');
  for (const [id, by] of Object.entries(STORIES)) for (const [lv, steps] of Object.entries(by)) for (const [what, prompt, opts] of steps) if (what === 'ask') for (const o of opts) if (o.tone === 'good') assert.notEqual(bare(prompt[0]), bare(o.ja), `${id} ${lv}: ${o.ja}`);
});
