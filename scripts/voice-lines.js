// Every line the app can say out loud, worked out from the course. scripts/record-voice.js records them.
import { readFileSync } from 'node:fs';
import { letter, parseTokens, plain } from '../client/text.js'; import { QUESTS, FARES, GOODS } from '../client/quests.js'; import { MANGA } from '../client/manga-data.js'; import { formsFor } from '../client/conj.js'; import { CALLS, LINES_ON_BOARD, MINUTES, nextStopText } from '../client/announce.js';
import { hereLine, officeLine } from '../client/geo-lines.js';
import { TALKS } from '../client/exchanges.js'; import { ROLE } from '../client/cast.js'; import { spoken } from '../client/colour-data.js'; import { questLines } from './quest-lines.js'; import { litterLines } from './litter-lines.js'; import { outingLines } from './outing-lines.js'; import { heartLines } from './heart-lines.js';
import { spokenRounds } from '../client/ride-rounds.js';
import { catalogue } from '../client/stamp-list.js'; import { bare } from '../client/stamp-format.js';
import { vendingLines } from './vending-lines.js';
import { voiceKey } from '../server/recordings.js'; import { ANIME } from '../client/anime-list.js'; import { parseStories } from '../client/story-text.js';
import { PEOPLE } from '../client/station-people.js'; import { linesOf } from '../client/station-pick.js';
const ja = s => /[ぁ-ヶ一-龠]/.test(s || '');
export { toKata } from '../server/say.js'; import { toKata } from '../server/say.js';
export async function voiceLines(c) {
  const lines = new Map(), exams = Object.values(c.exams).flat(), byWord = new Map(c.items.filter(i => i.word).map(i => [i.word, i]));
  // what: the text as spoken. read: how it should sound, where the course says. src: the same with readings marked.
  const put = (text, { read, src, who = 'n', kana } = {}) => { if (!ja(text)) return; const k = voiceKey(text + (kana ? '|' + kana : ''), who); if (!lines.has(k)) lines.set(k, { text: text.trim(), read, src, who, kana }); };
  const marked = (src, who) => { if (!ja(src)) return; src = src.replace(/[{}]/g, ''); const toks = parseTokens(src); put(plain(src), { src, who, read: toks.filter(t => !t.punct).map(t => t.segs.map(s => s.r ?? s.t).join('')).join('') }); for (const t of toks) if (!t.punct && ja(t.lemma)) { const i = byWord.get(t.lemma); put(t.lemma, { read: i?.kana || (t.lemma === t.surface ? t.segs.map(s => s.r ?? s.t).join('') : undefined) }); } };
  const voiceOf = (c, who) => c.spoken.people[who].voice, tapped = t => { if (!t.punct && ja(t.lemma)) put(t.lemma, { read: byWord.get(t.lemma)?.kana || (t.lemma === t.surface ? t.kana : undefined) }); };
  for (const i of c.items) {
  if (i.kind === 'kana') { put(i.char, { read: i.char }); put(letter(i.char)); } else if (i.kind === 'kanji') { put(i.kun[0] || i.on[0], {}); }
  else if (i.kind === 'grammar') for (const e of i.examples) marked(e.jp); else { put(i.word || i.phrase, { read: i.kana }); for (const e of i.examples || []) marked(e.jp); }
  }
  // Around Japan: every name, and the lines heard on the way. The facts are only ever read.
  for (const p of c.places || []) { put(p.word, { read: p.kana }); if (p.quiet) continue; if (p.type === 'city' || p.type === 'pref') marked(hereLine(p)[0]); if (p.type === 'city' && p.capital) marked(officeLine(p)[0]); }
  for (const j of c.journeys) for (const s of Object.values(j.scenes)) for (const l of s.steps) { if (l.jp) marked(l.jp); for (const o of l.choices || []) marked(o.jp); }
  // Conversations, in each speaker's own voice. Wrong answers are only ever read, so they aren't recorded.
  for (const t of [...(c.spoken?.talks || []), ...(c.spoken?.radio || [])]) { for (const l of t.lines) marked(l.jp, voiceOf(c, l.who)); for (const a of t.also || []) marked(a.jp); for (const a of t.ask) for (const x of [a.q, a.right, ...a.wrong]) if (ja(x) && !/[a-z]{2}/i.test(x)) for (const k of parseTokens(x)) tapped(k); }
  vendingLines(marked);
  // The short exchanges in lessons. Either side can be the one you hear.
  for (const t of TALKS) { marked(t.a); marked(t.b); }
  // The newspaper, read out by whoever wrote each article.
  for (const t of c.spoken?.news || []) { for (const l of t.lines) marked(l.jp, voiceOf(c, t.by)); for (const x of [t.talk, ...t.talk.say]) marked(x.jp); for (const x of [t.title, ...t.heads.map(x => x.jp), ...(t.chart ? [t.chart.jp, ...t.chart.rows.map(r => r.jp)] : []), ...t.ask.flatMap(a => [a.q, a.right, ...a.wrong])]) for (const k of parseTokens(x)) tapped(k); }
  for (const t of c.spoken?.briefs || []) for (const l of t.lines) marked(l.jp, voiceOf(c, 'アオイ'));
  // Everyone at My Station, each in their own voice. What the learner says back is in the usual one.
  for (const t of c.spoken?.station || []) for (const s of t.steps) { for (const l of linesOf({ steps: [s] })) for (const k of parseTokens(l.jp)) if (!k.punct && c.spoken.words[k.surface]) put(k.surface, { read: k.segs.map(x => x.r ?? x.t).join('') }); if (!s.pick) marked(s.jp, PEOPLE[t.who].voice); for (const o of s.pick || []) { marked(o.jp); for (const r of o.reply || []) marked(r.jp, PEOPLE[t.who].voice); } }
  for (const m of MANGA) { const all = [...m.panels, ...(m.pick?.options || m.pick || []).flatMap?.(o => o.panels || []) || []]; for (const p of all) for (const l of p.say || []) marked(l[2], ROLE[l[1]]); for (const o of m.pick?.options || (Array.isArray(m.pick) ? m.pick : [])) if (o.jp) marked(o.jp); }
  // Anime, each part in the voice its cast list gives. Answers are spoken as well, and so are the replies to them.
  for (const a of ANIME) { const m = parseStories(readFileSync(new URL('../client/anime/' + a.file, import.meta.url), 'utf8')).stories[0], voice = who => { const v = m.cast?.[who]?.voice; return !who ? 'P' : v === '-' || !v ? 'n' : v; }; if (m.next) marked('次回[じかい] 、 「 ' + m.next.jp + ' 」 。', 'P'); for (const q of m.asks) for (const o of q.o) marked(o, 'P'); /* quiz answers, read out when they're tapped */ for (const x of [...m.scenes, ...(m.endings || []).flatMap(e => e.scenes), ...['before', 'always', 'next'].flatMap(k => m[k]?.scenes || [])]) for (const t of x.steps) if ((t.t === 'say' || t.t === 'talk') && t.how !== 'write') { marked(t.jp, voice(t.who)); for (const o of t.options || []) { if (t.asHow !== 'write') marked(o.jp, voice(t.as)); if (o.back) marked(o.back.jp, voice(t.who)); } } }
  for (const q of exams) for (const l of q.script || []) put(l.text, { who: l.voice === 'B' ? 'B' : 'n' });
  for (const q of exams.filter(q => q.spokenOptions)) q.options.forEach((o, i) => put(`${['いち', 'に', 'さん', 'よん'][i]}。${o}`));
  for (const t of spoken()) marked(t); // Colour trains
  for (const t of ['いってらっしゃい', '次は、各駅。各駅です。', 'こんにちは', 'あ']) put(t);
  for (const g of Object.values(GOODS)) marked(g[0]);
  // Announcements and prices the games make up as they go
  for (let h = 4; h <= 12; h++) for (const m of MINUTES) for (const say of CALLS.time) put(say(h, m));
  for (let p = 1; p <= 14; p++) for (const say of CALLS.platform) put(say(p)); for (let n = 12; n <= 98; n++) for (const x of [10, 100]) put(`${n * x}円になります。`);
  for (const p of c.pitch || []) { const b = toKata(p.kana + 'が').match(/.[ャュョァィゥェォ]?/g); /* by beat: キャ is one */ b.splice(p.accent || b.length, 0, "'"); put(p.word + 'が', { kana: b.join('') }); }
  await questLines({ QUESTS, FARES, GOODS, ROLE, put, marked }); litterLines({ marked });
  // The getting-around games: stops, gates and how each bus works.
  for (const [t, who] of spokenRounds()) marked(t, ROLE[who]);
  outingLines((t, w) => marked(t, ROLE[w]));
  heartLines((t, w) => marked(t, ROLE[w]));
  // Switch the track has its own sentences, written with the particle in braces.
  const track = /^const P = (\[.*\]);$/m.exec(readFileSync(new URL('../client/games.js', import.meta.url), 'utf8')); if (!track) throw new Error('No sentences found for Switch the track'); for (const [t] of new Function('return ' + track[1])()) { const x = t.replace(/[{}]/g, ''); put(x, { read: x.replace(/ /g, '') }); }
  for (let p = 1; p <= 14; p++) { put(`${p}番線`); put(`${p}番線で待ちます。`); }
  for (const [src] of LINES_ON_BOARD) marked(src); for (const st of c.stations) put(nextStopText(st.jp));
  // The stamp book reads out every stamp's name, and the words in its picture.
  for (const s of catalogue(c)) for (const [x, kana] of [[s.ja, s.kana], ...(s.words || []).map(([w]) => [w])]) if (ja(x)) put(bare(x), { src: x, read: kana || (/\[/.test(x) ? parseTokens(x).filter(t => !t.punct).map(t => t.segs.map(g => g.r ?? g.t).join('')).join('') : undefined) });
  // Every form the verb workshop can ask for
  for (const v of c.items.filter(i => i.kind === 'vocab' && (['v1', 'v5', 'vk', 'adj-i', 'adj-na'].includes(i.pos) || (i.pos === 'vs' && i.kana.endsWith('する'))))) for (const x of Object.values(formsFor(v))) put(x, { read: x });
  return lines;
}
