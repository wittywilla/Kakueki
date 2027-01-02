// "How are you, really?": every lesson at every level, the page of people to talk to, the heads-ups, and the promises about what's kept.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.Audio ??= class {}; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: true, addEventListener() {} }); globalThis.location ??= { hash: '' }; globalThis.Node ??= class {}; globalThis.ResizeObserver ??= class { observe() {} };
const el = () => new Proxy(Object.assign(Object.create(Node.prototype), { style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, replace() {} }, dataset: {} }), { get: (o, k) => (k in o ? o[k] : k === 'querySelectorAll' ? () => [] : k === 'querySelector' ? () => null : () => el()), set: (o, k, v) => ((o[k] = v), true) });
globalThis.document ??= { createElement: el, createElementNS: el, createTextNode: el, addEventListener() {}, getElementById: () => null, documentElement: { dataset: {}, style: { setProperty() {} } }, querySelector: () => null, querySelectorAll: () => [] };
const { parseTokens, plain, hasKanji, hasJapanese } = await import('../client/text.js'), { HEART } = await import('../client/heart-list.js'), { TALES } = await import('../client/heart-tales.js'), { HEART_RULES, CARE, KEPT, NATIVE } = await import('../client/heart-rules.js'), { HEADS } = await import('../client/heart-heads.js'), { TALK_LINES, TALK_ON } = await import('../client/talk-lines.js');
const { PEOPLE } = await import('../client/heart-talk.js'), { tell, LEVELS } = await import('../client/outing-talk.js'), { view, PLACES } = await import('../client/heart-art.js'), { ROLE } = await import('../client/cast.js'), { MANGA } = await import('../client/manga-data.js'), { ANIME } = await import('../client/anime-list.js');
const dir = new URL('../client/', import.meta.url), file = f => readFileSync(new URL(f, dir), 'utf8'), seen = new Map();
const read = (src, at, tap) => { assert.ok(src && typeof src === 'string', `${at}: nothing to read`); if (tap) seen.set(src, at); for (const t of parseTokens(src)) { assert.ok(!/[[\]|]/.test(t.surface), `${at}: stray markup in ${t.surface}`); for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${at}: no reading for ${g.t} in ${plain(src)}`); } };
const pair = (x, at, tap) => { read(x[0], at, tap); assert.ok(x[1] && !hasKanji(x[1].replace(/[「『（(]?[一-龯々ぁ-んァ-ンー、〜]+/g, '')), `${at}: no English for ${plain(x[0])}`); };
const scene = (n, o, at) => { assert.ok(PLACES.includes(n), `${at}: ${n}`); const s = view(n, o); assert.ok(s.length > 400 && !/NaN|undefined/.test(s), `${at}: ${n}`); };
const player = (at, lv) => { const k = { lv, ja: false, g: {}, sfx() {}, ring() {}, ambience() {}, show() {}, live: async v => v, J: el, t: el, s: x => x, slip() {}, scene: (n, o) => scene(n, o, at), async say(who, ja, en) { assert.ok(PEOPLE[who], `${at}: who is ${who}?`); assert.ok(who in ROLE, `${at}: ${who} has no voice`); pair([ja, en], at, true); }, async tellAbout(x, mood, rule) { pair(x, at); if (rule) assert.ok(HEART_RULES[rule], `${at}: ${rule}`); },
  async ask(prompt, opts) { pair(prompt, at); assert.ok(opts.length > 1 && opts.some(o => o.tone === 'good'), at); assert.equal(new Set(opts.map(o => plain(o.ja))).size, opts.length, `${at}: the same answer twice`); for (const o of opts) { read(o.ja, at); assert.ok(o.en, at); pair(o.note, at); } return opts.find(o => o.tone !== 'oops'); },
  async read({ prompt, title, rows, answer, good, wrong }) { for (const x of [prompt, title, ...rows, good, wrong]) pair(x, at); assert.ok(rows[answer], at); }, async number() { assert.fail(`${at}: nothing here is counted`); } }; return k; };

test('every lesson has its own story at each level, and all of them play to the end', async () => {
  assert.deepEqual(Object.keys(TALES).sort(), HEART.map(q => q.id).sort());
  for (const [id, by] of Object.entries(TALES)) { assert.deepEqual(Object.keys(by).sort(), [...LEVELS].sort(), id); assert.equal(new Set(LEVELS.map(l => JSON.stringify(by[l]))).size, 6, id); for (const lv of LEVELS) { assert.equal(await tell(player(`${id} ${lv}`, lv), by[lv]), 'done'); assert.ok(by[lv].filter(s => s[0] === 'ask' || s[0] === 'read').length >= 2, `${id} ${lv}`); } }
});
test('only "finished" can ever be saved, and nothing else is kept or sent', () => {
  for (const q of HEART) { assert.deepEqual(Object.keys(q.endings), ['done'], q.id); assert.ok(q.endings.done[3]); }
  for (const f of readdirSync(dir).filter(f => /^(heart|talk-lines|manga-heart)/.test(f))) { const s = file(f); assert.ok(f.endsWith('.css') || !/localStorage\.setItem|indexedDB|fetch\(|\bapi\(|sendBeacon/.test(s), `${f} keeps or sends something`); assert.ok(file('sw.js').includes(`'/${f}'`), `${f} isn't kept for offline use`); }
});
test('facts have a source, a link and the day they were read, and the notices say what this is and isn\'t', () => {
  for (const [id, r] of Object.entries(HEART_RULES)) { pair([r.ja, r.en], id); assert.match(r.src[1], /^https:\/\//, id); assert.ok(r.src[0]); assert.match(r.on, /^20\d\d-\d\d-\d\d$/); } for (const x of [CARE, KEPT, NATIVE]) pair([x.ja, x.en], 'notice'); assert.match(CARE.en, /isn't medical advice/);
  const used = new Set(JSON.stringify(TALES).match(/"[a-z]+"/g)); for (const id of Object.keys(HEART_RULES)) assert.ok(used.has(`"${id}"`), `${id} isn't used in any lesson`);
});
test('the page of people to talk to has hours, a way to reach them, a source and a date', () => {
  assert.match(TALK_ON, /^20\d\d-/); for (const k of ['japan', 'languages', 'young', 'work', 'world']) assert.ok(TALK_LINES[k].length, k); const all = Object.values(TALK_LINES).flat(); assert.equal(new Set(all.map(x => x.id)).size, all.length);
  for (const x of all) { read(x.name, x.id); assert.ok(x.en && (x.tel || x.chat || x.link), x.id); for (const k of !x.place ? ['who', 'cost', 'hours', 'lang'] : x.tel ? ['who', 'hours', 'lang'] : ['who']) pair(x[k], `${x.id} ${k}`); assert.match(x.url, /^https:\/\//); assert.match(x.on, /^20\d\d-\d\d-\d\d$/); if (x.tel) assert.match(x.tel, /^[#+\d][\d -]+$/, x.id); }
});
test('every heavier story and every lesson has a calm heads-up, and each one leads somewhere real', () => {
  for (const q of HEART) pair(HEADS[q.id].note, q.id); const ids = new Set([...MANGA, ...ANIME].map(x => x.id)); for (const [id, x] of Object.entries(HEADS)) { pair(x.note, id); if (!id.startsWith('h-')) { assert.ok(ids.has(id), id); read(x.title, id); assert.ok(x.en && x.to.endsWith(id) && LEVELS.includes(x.level), id); } }
  for (const m of [...MANGA.filter(m => m.id.startsWith('m-h-')), ...ANIME.filter(a => a.series === 'one-stop-at-a-time')]) assert.ok(HEADS[m.id], `${m.id} needs a heads-up`);
});
test('suicide and self-harm are never mentioned, no label is put on anybody, and nobody is cured', () => {
  const told = readdirSync(dir).filter(f => /^(heart-tales|heart-heads|manga-heart)/.test(f)).map(file).join('\n') + file('anime/heart-01.txt') + file('anime/heart-02.txt');
  for (const w of ['自殺', '自死', '自傷', '死にたい', '消えたい', 'suicid', 'self-harm', 'kill', 'crazy', 'insane', 'psycho', 'lunatic', '狂', 'メンヘラ', 'キチガイ']) assert.ok(!told.toLowerCase().includes(w.toLowerCase()), w);
});
test('every word people say in the lessons can be tapped', async () => {
  const { wordHelp } = await import('../client/quest-words.js'), { loadContent } = await import('../server/content.js'), c = loadContent('/nonexistent'), known = new Set(c.items.flatMap(i => (i.word ? [i.word] : i.kind === 'grammar' ? i.title.split('・') : []))), missing = new Map();
  for (const [src, at] of seen) for (const t of parseTokens(src)) if (!t.punct && hasJapanese(t.surface) && !known.has(t.surface) && !known.has(t.lemma) && !t.gloss && !wordHelp(t.surface)) missing.set(t.surface, at + ': ' + plain(src));
  if (process.env.MISSING) writeFileSync(process.env.MISSING, [...missing].map(x => x.join('\t')).join('\n')); assert.equal(missing.size, 0, `${missing.size} words have no meaning: ${[...missing.keys()].slice(0, 60).join(' ')}`);
});

test('parental controls leave the support page alone', () => {
  assert.match(readFileSync(new URL('../client/heart.js', import.meta.url), 'utf8'), /h\('div\.httalk', \{ 'data-lock': '' \}\)/);
});

test('the page of people to talk to opens for somebody who isn\'t signed in, or can\'t reach their account', () => {
  const app = file('app.js'); assert.match(app, /!st\.user\) \{ tidyUp\(\); pauseReminders\(\); return needsTalk\(\) \? talkAlone\(\) : auth\(/); assert.match(app, /catch \(e\) \{ if \(needsTalk\(\)\) return talkAlone\(\);/);
});
