import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SETS, PSAS, STORIES, FACTS, WHO, VOICES, psaById, pickPsa, mayShow, topicsOf, CARE, OPEN } from '../client/psa-sets.js';
import { picture, frames, scene, hasScene, missing, PICTURES } from '../client/psa-pictures.js';
import { MOMENTS, momentLines, momentAnswers } from '../client/litter-moments.js';
import { KINDS, ADVICE } from '../client/psa-facts.js';
import { QUESTS } from '../client/quests.js';
import { ROLE } from '../client/cast.js';
import { parseTokens, hasKanji, hasJapanese } from '../client/text.js';
const LEVELS = ['NEW', 'N5', 'N4', 'N3', 'N2', 'N1'], code = f => readFileSync(new URL('../client/' + f, import.meta.url), 'utf8');
const read = (src, at) => { assert.ok(src && hasJapanese(src), `${at}: no Japanese`); for (const t of parseTokens(src)) { assert.ok(!/[[\]=|]/.test(t.surface), `${at}: stray markup in ${t.surface}`); for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${at}: no reading for ${g.t}`); else assert.match(g.r, /^[ぁ-んァ-ヶー]+$/, `${at}: ${g.r}`); } };
const both = (x, at) => { assert.ok(x.en, `${at}: no English`); read(x.ja, at); if (x.full) read(x.full, at); }, pair = (x, at) => { read(x[0], at); assert.match(x[1], /[a-z]/i, `${at}: no English`); };
const line = (l, at) => { assert.ok(!l[0] || l[0] in WHO, `${at}: nobody is called ${l[0]}`); pair([l[1], l[2]], at); };
const ends = q => Object.entries(q.story.nodes).filter(([, n]) => n.end), asks = q => Object.entries(q.story.nodes).filter(([, n]) => !n.end);
// Every line that can be tapped word by word.
const tapped = [...momentLines().map(l => l[1]), ...momentAnswers().map(a => a[0]), ...PSAS.flatMap(x => LEVELS.flatMap(lv => x.levels[lv].lines.map(l => l[1]))), ...STORIES.flatMap(q => Object.values(q.story.nodes).flatMap(n => [...LEVELS.flatMap(lv => n.lines[lv].map(l => l[1])), ...(n.mend?.then ? [n.mend.then.line[1]] : []), ...(n.mend ? [...LEVELS.flatMap(lv => n.mend.reply[lv].map(l => l[1])), ...n.mend.options.filter(o => o.ok).flatMap(o => [o.say[0], (o.full || o.say)[0]])] : [])]))];

test('litter: every fact names its place, its official page and the day it was read', () => {
  // Ministries, cities, wards and prefectures, and the association that runs Tokyo's metropolitan parks.
  const official = /^https:\/\/([\w-]+\.)*([\w-]+\.(go|lg)\.jp|tokyo-park\.or\.jp|city\.[\w-]+\.(tokyo\.)?jp|pref\.[\w-]+\.jp)\//;
  for (const [id, f] of Object.entries(FACTS)) { assert.ok(KINDS[f.kind], id); assert.ok(f.place[0], id); read(f.place[1], id); both(f, id); assert.ok(f.full, id); assert.ok(f.src[0] && f.phrase, id); assert.match(f.src[1], official, id); assert.match(f.on, /^20\d\d-\d\d-\d\d$/); }
  Object.values(KINDS).forEach(k => both(k, k.en)); both(ADVICE, 'advice'); const used = new Set([...PSAS.flatMap(x => x.facts), ...STORIES.flatMap(q => ends(q).flatMap(([, n]) => n.facts))]);
  for (const id of used) assert.ok(FACTS[id], id); assert.deepEqual(Object.keys(FACTS).filter(id => !used.has(id)), [], 'never shown'); });
test('litter: an administrative fine is never called a criminal one', () => { for (const f of Object.values(FACTS)) if (/過料/.test(f.phrase)) assert.ok(/過料/.test(f.full) && !/罰金/.test(f.full + f.ja) && !/crim/i.test(f.en)); });
test('litter: every notice has all six levels, a question with one right answer, and its picture', () => {
  assert.equal(new Set(PSAS.map(x => x.id)).size, PSAS.length);
  for (const x of PSAS) { both(x.title, x.id); both(x.alt, x.id); assert.ok(x.where.length && Array.isArray(x.facts), x.id); assert.ok(topicsOf(x).length && topicsOf(x).every(t => OPEN.includes(t) || CARE[t]), `${x.id}: ${x.topic}`); assert.equal(psaById(x.id), x); assert.deepEqual(Object.keys(x.levels), LEVELS);
    for (const lv of LEVELS) { const v = x.levels[lv], at = `${x.id} ${lv}`; v.lines.forEach(l => line(l, at)); if (x.form === 'ad') assert.equal(v.lines.length, frames(x), at); both(v.ask.q, at); both(v.ask.why, at); assert.match(v.ask.q.en, /[a-z]{2}/i, `${at}: the question needs English too`); assert.ok(v.ask.o.length >= 3); v.ask.o.forEach(o => pair(o, at)); assert.equal(new Set(v.ask.o.map(o => o[0])).size, v.ask.o.length, at); }
    for (const svg of (x.form === 'ad' ? Array.from({ length: frames(x) }, (_, i) => picture(x, i)) : [picture(x)])) { assert.match(svg, /^<svg/); assert.ok(!/NaN|undefined/.test(svg), x.id); } } });
test('litter: every wrong answer has a reason of its own, in both languages', () => { for (const x of PSAS) for (const lv of LEVELS) { const o = x.levels[lv].ask.o, at = `${x.id} ${lv}`; assert.equal(o[0].length, 2, at); const why = new Set(); for (const w of o.slice(1)) { assert.equal(w.length, 4, `${at}: ${w[1]}`); assert.match(w[2], /[.!?]$/, at); assert.ok(!hasKanji(w[2].replace(/[一-龯々]+\[[ぁ-んァ-ヶー]+\]/g, '')), `${at}: no reading in "${w[2]}"`); read(w[3], at); why.add(w[2]); } assert.equal(why.size, o.length - 1, at); } });
// あ isn't a form of ある. Only these exact words are looked at, so あの, うんと or はいる can't set it off. A plain gloss, as in うん=:yeah, is fine.
test('litter and trash: an interjection is never tagged as a form of some other word', () => { const bad = [], CRY = /^(?:あ|あっ|あら|あれ|ああ|わあ|わっ|うわ|おや|おっ|えっ|ええ|ねえ|さあ|まあ|ほら|うん|ううん|はい|いいえ|いや|いやいや|いえいえ|やあ|よし)$/;
  const see = (v, at) => { if (typeof v === 'string') { for (const t of hasJapanese(v) ? parseTokens(v) : []) if (CRY.test(t.surface) && t.lemma && t.lemma !== t.surface) bad.push(`${at}: ${t.surface}=${t.lemma}`); } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) see(x, `${at}.${k}`); };
  see(PSAS, 'notices'); STORIES.forEach(q => see(q.story.nodes, q.id)); see(MOMENTS, 'moments'); for (const [, w, l] of code('daily-trash.js').matchAll(/[ '「]([ぁ-んー]+)=([ぁ-ん一-龯]+)/g)) if (CRY.test(w) && w !== l) bad.push(`daily-trash: ${w}=${l}`); assert.deepEqual(bad, []); });
test('litter: the cigarette butt notice is hidden along with smoking', () => { const x = psaById('sprout'); assert.deepEqual(x.topic, ['litter', 'smoking']); assert.ok(!mayShow(x, undefined) && !mayShow(x, { on: true, topics: [] })); assert.ok(mayShow(x, { on: false }) && mayShow(x, { on: true, topics: ['smoking-alcohol'] }));
  for (const y of PSAS) if (/たばこ|吸\[す\]い殻/.test(JSON.stringify(y))) assert.ok([y.topic].flat().some(t => CARE[t]), y.id); });
test('litter: every story works at every level, and every ending is explained', () => {
  for (const q of STORIES) { const nodes = q.story.nodes; assert.ok(OPEN.includes(q.topic) || CARE[q.topic], q.id); assert.ok(q.page === '#/psa/story/' + q.id); assert.ok(QUESTS.includes(q)); read(q.title, q.id); both(q.about, q.id);
    for (const [k, n] of Object.entries(nodes)) { const at = `${q.id} ${k}`; assert.ok(hasScene(q, n.art), at); assert.deepEqual(Object.keys(n.lines), LEVELS, at); for (const lv of LEVELS) { assert.ok(n.lines[lv].length, at); n.lines[lv].forEach(l => line(l, `${at} ${lv}`)); }
      if (n.pay) { assert.ok(n.pay.yen > 0 && n.pay.yen <= 1480, at); assert.ok(nodes[n.to], at); continue; }
      if (!n.end) { both(n.ask, at); assert.ok(n.options.length > 1); n.options.forEach(o => { pair(o.say, at); if (o.full) pair(o.full, at); assert.ok(nodes[o.to], `${at} leads to ${o.to}`); }); continue; }
      assert.ok(q.endings[n.end], at); both(n.happened, at); assert.ok(n.facts.length, at); if (n.good) continue;
      both(n.why, at); both(n.instead, at); assert.ok(['light', 'serious', 'funny'].includes(n.tone), `${at}: ${n.tone}`); assert.ok(hasScene(q, n.mend.art), at); both(n.mend.prompt, at); assert.equal(n.mend.options.filter(o => o.ok).length, 1, at); for (const o of n.mend.options) { pair(o.say, at); if (o.full) pair(o.full, at); if (!o.ok) both(o.note, at); } for (const a of [n.mend.done, n.mend.then?.art]) assert.ok(!a || hasScene(q, a), at); if (n.mend.then) line(n.mend.then.line, at); for (const lv of LEVELS) n.mend.reply[lv].forEach(l => line(l, `${at} ${lv}`)); } }
  for (const q of STORIES) for (const k of [q.cover, ...Object.values(q.story.nodes).map(n => n.art)]) assert.ok(!/NaN|undefined/.test(scene(q, k)), k); });
test('litter: every ending can be reached from the start, and only those', () => {
  for (const q of STORIES) { const got = new Set(), seen = new Set(), walk = k => { if (seen.has(k)) return; seen.add(k); const n = q.story.nodes[k]; n.end ? got.add(n.end) : n.pay ? walk(n.to) : n.options.forEach(o => walk(o.to)); }; walk(q.story.start); assert.deepEqual([...got].sort(), Object.keys(q.endings).sort()); assert.equal(seen.size, Object.keys(q.story.nodes).length, 'a scene nobody can see'); assert.deepEqual(Object.keys(q.names).sort(), Object.keys(q.endings).sort()); Object.values(q.names).forEach(n => read(n, q.id)); assert.ok(ends(q).some(([, n]) => n.good) && ends(q).some(([, n]) => !n.good) && asks(q).length); } });
test('litter: every word can be tapped', async () => {
  const { wordHelp } = await import('../client/quest-words.js'), { loadContent } = await import('../server/content.js'), known = new Set(loadContent('/nonexistent').items.flatMap(i => (i.word ? [i.word] : i.kind === 'grammar' ? i.title.split('・') : []))), missing = new Set();
  for (const src of tapped) for (const t of parseTokens(src)) if (!t.punct && !t.gloss && hasJapanese(t.surface) && !known.has(t.lemma) && !known.has(t.surface) && !wordHelp(t.surface)) missing.add(t.surface);
  assert.deepEqual([...missing], []); });
test('litter: everyone who speaks has a voice', () => { for (const w of Object.keys(WHO)) assert.ok(w === 'ミケ' || VOICES[w] || ROLE[w], w); });
test('litter: nothing here can take away points, streaks, stamps or progress', () => {
  for (const f of ['psa.js', 'psa-kit.js', 'psa-moment.js', 'litter.js']) { const s = code(f), calls = [...s.matchAll(/\b(?:api|send)\('([^']+)'/g)].map(m => m[1]); assert.deepEqual(calls, f === 'litter.js' ? ['scenes'] : [], f); assert.ok(!/streak\b|cards\.delete|method: *'DELETE'|wallet *[-+*]=|\bspend\b/.test(s), f); assert.ok(!/showModal/.test(s) || f === 'psa.js', f); } });
test('litter: going back to an ending only ever adds to it, and points are given once', async () => {
  const { start } = await import('./litter-kit.js'), s = await start(); try { let last = 0; for (const q of STORIES) for (const end of Object.keys(q.endings)) for (const turn of [1, 2]) { const r = await s.post('scenes', { id: q.id, ending: end, day: '2027-01-01' }); assert.equal(r.scenes[q.id][end], turn); const now = JSON.stringify(r.wallet).match(/\d+/g)?.map(Number).reduce((a, b) => a + b, 0) || 0; assert.ok(now >= last, 'points went down'); if (turn === 2) assert.equal(now, last); last = now; } const bad = await s.raw('scenes', { id: 'g-bag', ending: 'nothing', day: '2027-01-01' }); assert.ok(bad.status >= 400); } finally { await s.stop(); } });
test('litter: notices take turns, and never come back the same day', async () => {
  const list = ['a', 'b', 'c'].map(id => ({ id, form: 'poster', where: ['station'] })), mix = a => [...a], now = 1e12, H = 36e5;
  assert.equal(pickPsa('poster', 'station', { list, seen: {}, now, mix }).id, 'a'); assert.equal(pickPsa('poster', 'station', { list, seen: { a: { shown: now - H } }, now, mix }).id, 'b'); assert.equal(pickPsa('poster', 'station', { list, seen: { a: { shown: now - 90 * H }, b: { shown: now - 60 * H }, c: { opened: now - 99 * H } }, now, mix }).id, 'c');
  assert.equal(pickPsa('poster', 'station', { list, seen: Object.fromEntries(list.map(x => [x.id, { shown: now - H }])), now, mix }), null); assert.equal(pickPsa('ad', 'station', { list, seen: {}, now, mix }), null); assert.equal(pickPsa('poster', 'moon', { list, seen: {}, now, mix }), null); });
test('litter: all its files are kept for use without a connection', () => { const sw = code('sw.js'); for (const f of ['psa.js', 'psa-kit.js', 'psa-list.js', 'psa-sets.js', 'psa-pictures.js', 'psa-topics.js', 'psa-facts.js', 'psa-art.js', 'psa-words.js', 'psa.css', 'litter.js', 'litter-bag.js', 'litter-walk.js', 'litter-places.js', 'litter-moments.js', 'psa-moment.js', 'psa-more.js', 'psa-more-art.js', 'litter-art.js', 'litter-stamps.js']) assert.ok(sw.includes(`'/${f}'`), f); });
test('notices and stories: sets fit together, and the same name or id never means two things', () => {
  assert.deepEqual(missing(), []); assert.deepEqual(Object.keys(PICTURES).sort(), SETS.map(x => x.id).sort()); for (const l of [SETS, PSAS, STORIES]) assert.equal(new Set(l.map(x => x.id)).size, l.length);
  for (const key of ['facts', 'who', 'voices']) { const had = {}; for (const s of SETS) for (const [k, v] of Object.entries(s[key] || {})) { if (k in had) assert.deepEqual(v, had[k], `${key}: ${k} in ${s.id}`); had[k] = v; } }
  for (const s of SETS) if (s.stories?.length) { both(s.heading, s.id); assert.ok(s.stamps, s.id); } });
test('notices and stories: a topic with care is hidden until an account may see it, everywhere', () => {
  const kid = { topic: 'smoking' };
  for (const [c, yes] of [[undefined, false], [null, false], [{ on: false }, true], [{ on: true, topics: [] }, false], [{ on: true }, false], [{ on: true, topics: ['smoking-alcohol'] }, true]]) { assert.equal(mayShow(kid, c), yes, JSON.stringify(c)); assert.ok(mayShow({ topic: 'litter' }, c) && mayShow({}, c)); assert.ok(!mayShow({ topic: 'smokng' }, c), 'a topic nobody knows'); }
  // The places that list or open quests, stamps and notices.
  for (const [f, n] of [['scenes.js', 4], ['stops.js', 1], ['today.js', 1], ['psa.js', 5], ['litter.js', 1]]) assert.ok((code(f).replace(/^import.*$/gm, '').match(/\b(shown|counted)\b/g) || []).length >= n, f);
  assert.match(code('my-stamps.js'), /shown as allowed/); assert.match(code('my-stamps.js'), /allowed\(q\)/); });
test('litter: the moments inside quests are explained, can be skipped, and are never scored', () => {
  for (const m of MOMENTS) { assert.deepEqual(Object.keys(m.line), LEVELS, m.id); Object.values(m.line).forEach(l => line(l, m.id)); [m.good.line, m.bad.line].forEach(l => line(l, m.id)); both(m.ask, m.id); [m.good.say, m.bad.say, m.bad.fix.ok, m.bad.fix.no].forEach(x => pair(x, m.id)); for (const k of ['happened', 'why', 'instead']) { both(m.bad[k], m.id); assert.ok(m.bad[k].full, m.id); } both(m.bad.fix.note, m.id); assert.ok(m.facts.length && m.facts.every(f => FACTS[f]), m.id); assert.ok(PICTURES.litter.scene[m.art], m.id); }
  const used = ['quests.js', 'journey.js', 'people.js'].flatMap(f => [...code(f).matchAll(/s\.trash\('(\w+)'\)/g)].map(x => x[1])); assert.deepEqual(used.sort(), MOMENTS.map(m => m.id).sort());
  const s = code('psa-moment.js'); assert.match(s, /'skip'/); assert.ok(!/asked|right\+\+|record\(/.test(s)); });
test('litter: Japanese inside English has readings too, and no markup is left showing', () => {
  const see = (v, at) => { if (Array.isArray(v)) v.forEach((x, i) => see(x, `${at}.${i}`)); else if (v && typeof v === 'object') { for (const [k, x] of Object.entries(v)) if (k === 'en' && !/alt$/.test(at)) { assert.ok(!hasKanji(x.replace(/[一-龯々]+\[[ぁ-んァ-ヶー]+\]/g, '')), `${at}: no reading in "${x}"`); assert.ok(!/=/.test(x), `${at}: stray markup in "${x}"`); } else see(x, `${at}.${k}`); } };
  for (const x of PSAS) { see({ title: x.title }, x.id); for (const lv of LEVELS) see(x.levels[lv].ask, `${x.id} ${lv}`); } for (const q of STORIES) see(q.story.nodes, q.id); see(MOMENTS, 'moments'); see(FACTS, 'facts'); for (const [id, f] of Object.entries(FACTS)) for (const t of parseTokens(f.src[0].replace(/\s/g, ''))) for (const g of t.segs) assert.ok(g.r || !hasKanji(g.t), `${id}: no reading for ${g.t} in its source`); });
