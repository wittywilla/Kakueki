// Every anime episode: that it loads, can be read and tapped, and can be played to both of its endings.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { ANIME } from '../client/anime-list.js'; import { parseStories } from '../client/story-text.js'; import { parseTokens, hasKanji } from '../client/text.js'; import { CAST } from '../client/cast.js'; 
const file = f => readFileSync(new URL('../client/anime/' + f, import.meta.url), 'utf8'), load = a => parseStories(file(a.file)), { series, problems } = parseStories(file('series.txt'));
const scenes = m => [...m.scenes, ...(m.endings || []).flatMap(e => e.scenes), ...['before', 'always', 'next'].flatMap(k => m[k]?.scenes || [])], lines = m => scenes(m).flatMap(x => x.steps.filter(t => t.t === 'say' || t.t === 'talk'));
const japanese = m => [m.title, ...lines(m).flatMap(t => [t.jp, ...(t.options || []).flatMap(o => [o.jp, ...(o.back ? [o.back.jp] : [])])]), ...m.asks.flatMap(a => [a.q, ...a.o]), ...(m.endings || []).map(e => e.jp), ...scenes(m).filter(x => x.chapter).map(x => x.chapter.jp), ...(m.next ? [m.next.jp] : [])];

// Two separate stories at two levels, kept together because they're about the same thing.
const MIXED = 'one-stop-at-a-time';
test('the series file covers every level, and each series has a studio and a song', () => {
  assert.deepEqual(problems, []); assert.deepEqual([...new Set(series.filter(s => s.id !== MIXED).map(s => s.level))].sort(), ['N1', 'N2', 'N3', 'N4', 'N5', 'NEW']); assert.equal(new Set(series.map(s => s.id)).size, series.length); for (const s of series) assert.ok(s.studio && s.theme && s.about, s.id);
});
test('the list and the episode files agree', () => {
  assert.deepEqual(ANIME.map(a => a.file).sort(), readdirSync(new URL('../client/anime/', import.meta.url)).filter(f => f.endsWith('.txt') && f !== 'series.txt').sort()); assert.equal(new Set(ANIME.map(a => a.id)).size, ANIME.length);
  for (const a of ANIME) { const r = load(a); assert.deepEqual(r.problems, [], a.file); const [m] = r.stories; assert.deepEqual([m.id, m.level, m.series, m.number, m.title, m.en, m.kind], [a.id, a.level, a.series, a.n, a.title, a.en, 'anime']); assert.ok(series.some(s => s.id === m.series && (s.id === MIXED || s.level === m.level || m.id === 'a-new-1' && s.level === 'N5')), a.id); assert.ok(a.star.length <= 2); }
});
test('every episode has questions to answer, two endings, and a quiz with explanations', () => {
  for (const a of ANIME) { const [m] = load(a).stories, talks = lines(m).filter(t => t.t === 'talk'); assert.ok(talks.length >= 2, a.id); assert.ok(talks.every(t => t.as && m.cast[t.who]), a.id); assert.ok(talks.some(t => t.options.some(o => o.kind === 'wrong')) && talks.some(t => t.options.some(o => o.kind === 'near')), a.id); assert.deepEqual(m.endings.map(e => e.end), ['good', 'oops']); assert.ok(m.asks.length >= 3 && m.asks.every(q => q.why && q.en && q.o.length === 3), a.id); }
});
test('an ending that depends on one answer says which one', t => {
  // These say it. For the others it's a note to whoever writes them, until they do.
  const SAY = /^(new-01|hello-mike-0[1-4]|n5-0[1-3]|n4-0[1-3]|n3-0[1-3]|n1-0[1-3])\.txt$/; for (const a of ANIME) { const { warnings } = load(a); if (SAY.test(a.file)) assert.deepEqual(warnings, [], a.file); else for (const w of warnings) t.diagnostic(`${a.file} line ${w.line}: ${w.message}`); }
});
test('everyone who speaks has a name, a figure and a voice, and is on stage when they do', () => {
  for (const a of ANIME) { const [m] = load(a).stories; for (const x of scenes(m)) { const here = new Set((x.who || []).map(w => w[0])); for (const t of x.steps) { if (t.t === 'fig') t.off ? here.delete(t.name) : here.add(t.name); if ((t.t === 'say' || t.t === 'talk') && t.who) { const c = m.cast[t.who]; assert.ok(c, `${a.id}: ${t.who} isn't in the cast`); assert.ok(c.voice === '-' || CAST[c.voice], c.voice); if (t.figure && !['think', 'write', 'off', 'phone'].includes(t.how)) assert.ok(here.has(t.figure), `${a.id}: ${t.who} speaks without being there: ${t.en}`); if (t.as && !t.asHow) assert.ok(here.has(t.asFigure), `${a.id}: ${t.as} answers without being there`); } } }
    // Two people in one episode never share a voice.
    const voices = Object.values(m.cast).map(c => c.voice).filter(v => v !== '-'); assert.equal(new Set(voices).size, voices.length, a.id); }
});
test('every kanji in the anime has a reading, and every word can be tapped', async () => {
  const { MANGA_WORDS } = await import('../client/manga-words.js'), { loadContent } = await import('../server/content.js'), c = loadContent('/nonexistent'), known = new Set(c.items.flatMap(i => (i.word ? [i.word] : i.kind === 'grammar' ? i.title.split('・') : []))), missing = new Set();
  for (const a of ANIME) { const [m] = load(a).stories, cast = new Set(Object.keys(m.cast)); for (const src of japanese(m)) for (const t of parseTokens(src)) { for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${a.id}: ${g.t}`); if (!t.punct && !known.has(t.lemma) && !known.has(t.surface) && !MANGA_WORDS[t.surface] && !c.spoken.words[t.surface] && !m.words?.[t.surface] && !cast.has(t.surface)) missing.add(`${a.id}: ${t.surface}`); } }
  assert.deepEqual([...missing], []);
});
test('everything the player says can be in Japanese only, with readings', async () => {
  const { SAY, pair, romaji } = await import('../client/anime-ja.js'), ok = (s, where) => { assert.ok(s, where); for (const t of parseTokens(s)) for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${where}: ${g.t}`); };
  for (const k of Object.keys(SAY)) { const [en, ja] = pair(k, 'テスト', 'テスト'); if (['other', 'keep'].includes(k)) assert.ok(en && ja === ''); else { ok(ja, k); assert.ok(en || k === 'meaning', k); } }
  for (const a of ANIME) { const [m] = load(a).stories; ok(a.showJa, a.id); ok(m.noteJa, a.id); for (const e of m.endings) ok(e.noteJa, `${a.id} ${e.end}`); for (const q of m.asks) ok(q.whyJa, `${a.id}: ${q.en}`); }
  assert.equal(romaji('これ は 、 駅[えき] です 。 はい ！'), 'Kore wa, eki desu. Hai!');
});
test('the newcomer episodes stay short, and their answers are in English too', () => {
  for (const a of ANIME.filter(a => a.level === 'NEW')) { const m = load(a).stories[0]; for (const t of lines(m)) assert.ok(parseTokens(t.jp).filter(x => !x.punct).length <= 8, t.en); assert.ok(m.subtitles === 'on' && m.asks.every(q => q.oEn || q.o.every(o => /^[ -~]+$/.test(o))), a.id); }
});
test('every episode is part of a serial: chapters, a cliffhanger after both endings, a preview and a stamp', async () => {
  const { ANIME_STAMPS } = await import('../client/stamp-anime.js'), { stampsFrom } = await import('../scripts/anime-stamps.js'); assert.deepEqual(ANIME_STAMPS, stampsFrom(), 'run: node scripts/anime-stamps.js');
  for (const a of ANIME) { const [m] = load(a).stories; assert.ok(scenes(m).filter(x => x.chapter).length >= 3, a.id); assert.ok(m.always && m.next && m.stamp, a.id); if (a.n > 1 && a.series !== MIXED) assert.ok(m.before, `${a.id} needs a recap`); }
});
test('staff in the manga look the way they sound', async () => {
  const { MANGA } = await import('../client/manga-data.js'), { WHO } = await import('../client/story-names.js'); let n = 0;
  for (const m of MANGA) for (const q of [...m.panels, ...(m.pick?.options.flatMap(o => o.panels) || [])]) { const there = (q.who || []).map(v => v[0]).filter(f => f === 'clerk' || f === 'attendant'); for (const [, who] of q.say) if (there.length && ['clerk', 'attendant'].includes(WHO[who])) { n++; assert.ok(there.includes(WHO[who]), `${m.id}: ${who} should be drawn as ${WHO[who]}`); } }
  assert.ok(n > 15);
});
test('a character has the same voice everywhere, and one that suits how they look', async () => {
  const { ALWAYS, ROLE, SUITS } = await import('../client/cast.js'), { WHO } = await import('../client/story-names.js');
  for (const a of ANIME) for (const [name, c] of Object.entries(load(a).stories[0].cast)) { const v = c.voice === '-' ? 'n' : c.voice, en = c.en ?? c.english ?? c.name; assert.ok(en, `${a.id}: ${name} has no English name`); if (ALWAYS[en]) assert.equal(v, ALWAYS[en], `${a.id}: ${en}`); if (SUITS[c.figure]) assert.ok(SUITS[c.figure].includes(v), `${a.id}: ${name} is drawn as ${c.figure} but has voice ${v}`); }
  for (const [ja, en] of Object.entries({ ミケ: 'Mike', ハル: 'Haru', メイ: 'Mei', ケン: 'Ken', おばあさん: 'Grandma', ミミ: 'Mimi', マイマイ: 'Maimai', くまだ: 'Kumada', ペン田: 'Penda', ポンコツ3号: 'Ponkotsu No. 3' })) assert.equal(ROLE[ja] || 'n', ALWAYS[en], ja);
  for (const [who, fig] of Object.entries(WHO)) if (SUITS[fig] && who in ROLE) assert.ok(SUITS[fig].includes(ROLE[who] || 'n'), `${who} is drawn as ${fig} but has voice ${ROLE[who]}`);
});
// The list of parts and the checker for a design come with the stamps. Until both are in the app, there's nothing to compare with.
test('every anime stamp can be drawn: its parts exist, and its ink is dark enough to read', async t => {
  const dir = new URL('../client/', import.meta.url); if (!['stamp-parts.js', 'stamp-format.js'].every(f => existsSync(new URL(f, dir)))) return t.skip('the stamps are not in yet');
  const { ANIME_STAMPS } = await import('../client/stamp-anime.js'), { PARTS } = await import(new URL('stamp-parts.js', dir)), { checkDesign } = await import(new URL('stamp-format.js', dir));
  for (const s of ANIME_STAMPS) { for (const p of s.design.parts) assert.ok(Object.hasOwn(PARTS, p.part), `${s.id}: there's no stamp part called "${p.part}"`); assert.doesNotThrow(() => checkDesign(s.design, { ours: true }), undefined, s.id); }
});
test('English can be marked to light up with the Japanese, and a mistake is explained', () => {
  const src = en => `# t-1 | N5 | 猫[ねこ] | Cat\n@ kind anime\n@ cast ミケ mike n Mike\n[park wide] Mike sits.\nmike C happy\nミケ> 駅[えき] の 猫[ねこ] です=だ 。 駅[えき] ！ | ${en}`, said = en => parseStories(src(en)), line = r => r.stories[0]?.scenes[0].steps.find(t => t.t === 'say'), why = en => said(en).problems.map(p => p.message).join(' ');
  const t = line(said("{です I'm} the {駅 station} {猫 cat}. {駅#2 Station}!")); assert.equal(t.en, "I'm the station cat. Station!"); assert.deepEqual(t.at, [["I'm", [3]], [' the '], ['station', [0]], [' '], ['cat', [2]], ['. '], ['Station', [5]], ['!']]);
  assert.equal(line(said("I'm the station cat.")).at, undefined); assert.deepEqual(line(said('{猫+です A cat}.')).at[0], ['A cat', [2, 3]]);
  assert.match(why('{犬 A dog}.'), /isn't a word in this line/); assert.match(why('{猫#2 A cat}.'), /isn't a word/); assert.match(why('{猫 A cat.'), /needs its own/); assert.match(why('{猫} A cat.'), /needs a Japanese word/);
  const WAITING = []; // finished before marks existed. Take a series off this list once its English is marked.
  for (const a of ANIME.filter(a => ['NEW', 'N5'].includes(a.level) && !WAITING.some(w => a.id.startsWith(`a-${w}-`)))) { const all = lines(load(a).stories[0]), marked = all.filter(t => t.at); assert.ok(marked.length > all.length * .6, `${a.id}: ${marked.length} of ${all.length} lines are marked`); for (const t of marked) assert.equal(t.at.map(x => x[0]).join(''), t.en, a.id); }
});
test('rain and snow still show when motion is off', () => { const css = readFileSync(new URL('../client/anime.css', import.meta.url), 'utf8'), js = readFileSync(new URL('../client/anime.js', import.meta.url), 'utf8'); assert.match(css, /prefers-reduced-motion:reduce\)\{[^@]*\.tvsky i\{top:var\(--y\)\}/); assert.match(js, /--y:\$\{/); });

test('the Japanese-only class on the page restyles nothing but the words', () => {
  const dir = new URL('../client/', import.meta.url);
  for (const f of readdirSync(dir).filter(x => x.endsWith('.css') && x !== 'anime.css')) assert.ok(!/(^|[\s,{}])\.onlyja\b/.test(readFileSync(new URL(f, dir), 'utf8')), `${f} styles .onlyja, which the anime player puts on the whole page`);
});
