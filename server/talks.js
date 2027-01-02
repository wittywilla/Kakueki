// Conversations at stops (content/talks-*.txt) and Ekimae Radio (content/radio.txt). The format is explained in docs/CONTENT.md.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseTokens, hasJapanese } from '../client/text.js';
import { CAST } from '../client/cast.js';
import { REACTIONS } from '../client/react.js';
import { loadNews } from './news.js';
import { loadBriefs } from './briefs.js';
import { loadStation, stationWords } from './station.js';
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'], FACES = ['mike', 'shiba', 'rabbit', 'bear', 'tanuki', 'penguin', 'redpanda', 'speaker'], YOU = 'ミケ';
const cut = s => s.split('|').map(x => x.trim());
// Kanji without a reading, or a stray bracket, in the file's own writing.
const bare = jp => parseTokens(jp).some(t => t.segs.some(s => !s.r && /[\p{Script=Han}々〆ヶ[\]]/u.test(s.t)));

// ---- dictionary forms ----
// Works out 食べました → 食べる, so the files don't have to spell it out. Each step takes an ending off and says what should be left: a masu stem (i), a te form (t), a negative stem (a), an adjective (j) or a whole verb (v).
const I = 'いきぎしちにびみり', U = 'うくぐすつぬぶむる', A = 'わかがさたなばまら', E = 'えけげせてねべめれ', O = 'おこごそとのぼもろ';
const ENDS = [
  ...'ました ませんでした ません ましょう ましょうか ます まして ませんか たい たくない たかった たくて ながら なさい やすい やすく にくい そう つつ がち'.split(' ').map(x => [x, '', 'v', 'i']), ...'すぎる すぎて すぎた すぎます すぎました'.split(' ').map(x => [x, '', 'v', 'i']),
  ['た', 'て', 'v', 't'], ['だ', 'で', 'v', 't'], ['たら', 'て', 'v', 't'], ['だら', 'で', 'v', 't'], ['たり', 'て', 'v', 't'], ['だり', 'で', 'v', 't'], ['ちゃう', 'て', 'v', 't'], ['ちゃった', 'て', 'v', 't'], ['じゃった', 'で', 'v', 't'], ['てる', 'て', 'v', 't'], ['でる', 'で', 'v', 't'], ['てた', 'て', 'v', 't'],
  ...'ない なかった なくて ないで なければ なきゃ なく ず ずに'.split(' ').map(x => [x, '', 'v', 'a']),
  ...'くない くなかった くなくて くて かった く ければ さ すぎる すぎて そう そうに み'.split(' ').map(x => [x, 'い', 'j', 'j']),
];
function bases(w, as) {
  const out = []; const put = (s, k) => out.push([s, k]), last = w.at(-1), stem = w.slice(0, -1);
  if (as === 'v') {
    put(w, 'v'); for (const [end, to, , k] of ENDS) if (k !== 'j' && w.length > end.length && w.endsWith(end)) put(w.slice(0, -end.length) + to, k);
    if (/[てで]$/.test(w)) put(w, 't'); put(w, 'i');
    if (last === 'る' && E.includes(w.at(-2))) put(w.slice(0, -2) + U[E.indexOf(w.at(-2))], 'v'); // 書ける
    if (w.endsWith('られる')) put(w.slice(0, -3) + 'る', 'v'); if (/[れせ]る$/.test(w)) { put(w.slice(0, -2), 'a'); if (w.endsWith('させる')) put(w.slice(0, -3) + 'る', 'v'); }
    if (last === 'う' && O.includes(w.at(-2))) put(w.slice(0, -2) + U[O.indexOf(w.at(-2))], 'v'); if (w.endsWith('よう')) put(w.slice(0, -2) + 'る', 'v');
    if (last === 'ば' && E.includes(w.at(-2))) put(w.slice(0, -2) + U[E.indexOf(w.at(-2))], 'v'); if (w.endsWith('れば')) put(w.slice(0, -2) + 'る', 'v');
    if (E.includes(last)) put(stem + U[E.indexOf(last)], 'v'); if (last === 'ろ') put(stem + 'る', 'v');
  } else if (as === 'i') { put(w + 'る', 'v'); if (I.includes(last)) put(stem + U[I.indexOf(last)], 'v'); if (last === 'し') put(stem + 'する', 'v'); if (last === 'い') put(stem + 'る', 'v'); }
  else if (as === 'a') { put(w + 'る', 'v'); if (A.includes(last)) put(stem + U[A.indexOf(last)], 'v'); if (last === 'し') put(stem + 'する', 'v'); }
  else if (as === 't') { put(stem + 'る', 'v'); for (const [end, to] of [['って', 'うつるく'], ['んで', 'むぶぬ'], ['いて', 'く'], ['いで', 'ぐ'], ['して', 'す']]) if (w.endsWith(end)) for (const u of to) put(w.slice(0, -2) + u, 'v'); if (w.endsWith('して')) put(w.slice(0, -2) + 'する', 'v'); }
  return out;
}
// Short kana words look like too many others to guess at, so these are spelt out.
const ODD = Object.fromEntries(Object.entries({
  する: 'した したい したら したり して しない しないで しなく しなければ しなきゃ します しました しません しまして しましょう しよう しろ すれば される された させて しちゃった してる しすぎた', くる: 'きた きたら きて きました きます きません きまして こない こよう', いる: 'いた いたら いて いない いなかった いなく いなくて いました います いません いまして いよう いれば',
  ある: 'あれば', いい: 'よかった よくて よくない よければ よさそう よくなる よく', ない: 'なかった なくて なければ', やる: 'やっちゃった', しまう: 'しまった しまって しまいました しまい', つく: 'ついて ついた', かける: 'かけて かけた かけます', かえる: 'かえたい', 行く: '行って 行った いって いった 行かせて',
  分かれる: '分かれて', みる: 'みたら みて みます みました みません みましょう みれば',
}).flatMap(([w, l]) => l.split(' ').map(x => [x, w])));
export function dictionaryForm(surface, kana, vocab) {
  if (vocab.has(surface)) return surface;
  if (/^来[^年週月日]/.test(surface)) return vocab.has('来る') ? '来る' : null; if (ODD[surface]) return vocab.has(ODD[surface]) ? ODD[surface] : null;
  const ok = w => vocab.get(w)?.some(v => v.kana[0] === kana[0] || w === v.kana), verb = w => vocab.get(w)?.some(v => /^v/.test(v.pos)), adj = w => vocab.get(w)?.some(v => v.pos === 'adj-i');
  if (surface.endsWith('する') && ok(surface.slice(0, -2))) return surface.slice(0, -2);
  // The shortest way back to a word in the course wins.
  let edge = [[surface, 'v']]; const seen = new Set();
  for (let n = 0; n < 6 && edge.length; n++) {
    const next = [];
    for (const [w, k] of edge) { const id = w + k; if (seen.has(id)) continue; seen.add(id); if (n && k === 'v' && verb(w) && ok(w)) return w; if (n && k === 'v' && w.endsWith('する') && ok(w.slice(0, -2))) return w.slice(0, -2); next.push(...bases(w, k)); }
    edge = next;
  }
  for (const [end, to, , k] of ENDS) if (k === 'j' && surface.endsWith(end)) { const w = surface.slice(0, -end.length) + to; if (adj(w) && ok(w)) return w; }
  return null;
}
// Adds =dictionary form to every word that needs it.
const SAME = new Set('は が を に で へ と も の や か ね よ な から まで より です でした ます だ さ わ し って たら なら'.split(' '));
function link(jp, vocab, words, memo) {
  const one = tok => { if (tok.includes('=') || SAME.has(tok)) return tok; const [t] = parseTokens(tok); if (!t || t.punct || words[t.surface] || vocab.has(t.surface)) return tok; const d = dictionaryForm(t.surface, t.kana, vocab); return d && d !== t.surface ? `${tok}=${d}` : tok; };
  return jp.trim().split(/\s+/).map(tok => memo.get(tok) ?? (memo.set(tok, one(tok)), memo.get(tok))).join(' '); // the same words turn up again and again
}

// ---- reading the files ----
export function parsePeople(text, file = 'talk-people.txt') {
  const out = {};
  text.split('\n').forEach((raw, i) => {
    const l = raw.trim(); if (!l || l.startsWith('//')) return; const [name, en, voice, face] = cut(l), bad = m => { throw new Error(`${file}, line ${i + 1}: ${m}`); };
    if (!name || !en || !face) bad('a person needs name | English | voice | face'); if (!CAST[voice]) bad(`there is no voice "${voice}"`); if (!FACES.includes(face)) bad(`there is no face "${face}"`); if (out[name]) bad(`${name} is here twice`);
    out[name] = { en, voice, face };
  }); return out;
}
export function parseWords(text, file = 'talk-words.txt') {
  const out = {}; text.split('\n').forEach((raw, i) => { const l = raw.trim(); if (!l || l.startsWith('//')) return; const [w, en] = cut(l); if (!w || !en) throw new Error(`${file}, line ${i + 1}: a word needs word | meaning`); out[w] = en; }); return out;
}
// kind is "talk" or "radio".
export function parseTalks(text, { kind = 'talk', people, file = '' }) {
  const out = []; let t, said, at;
  const bad = m => { throw new Error(`${file}, line ${at}: ${m}`); }, ja = (s, what) => { if (!s || !hasJapanese(s)) bad(`${what} needs Japanese`); if (bare(s)) bad(`every kanji needs its reading in [ ], in "${s}"`); return s; };
  const close = () => { if (!t) return; if (!t.lines.length) bad(`${t.id} has no lines`); if (!t.ask.length) bad(`${t.id} needs a question`); if (kind === 'talk') { if (!t.lines.some(l => l.who === YOU)) bad(`${t.id} has no part for the learner. Their lines start with ${YOU}>`); } };
  text.split('\n').forEach((raw, i) => {
    const l = raw.trim(); at = i + 1; if (!l || l.startsWith('//')) return;
    const mark = l[0], rest = l.slice(1).trim();
    if (mark === '@') {
      close(); const p = cut(rest), want = kind === 'talk' ? 6 : 5; if (p.length !== want || p.some(x => !x)) bad(`a header needs ${want} parts: ${kind === 'talk' ? 'id | line/stop | title | English title | goal | picture' : 'id | level | title | English title | kind of item'}`);
      if (out.some(x => x.id === p[0])) bad(`${p[0]} is used twice`); ja(p[2], 'the title'); const level = p[1].split('/')[0]; if (!LEVELS.includes(level)) bad(`there is no level "${level}"`);
      t = kind === 'talk' ? { id: p[0], level, stop: p[1], title: p[2], en: p[3], goal: p[4], scene: p[5] } : { id: p[0], level, title: p[2], en: p[3], about: p[4] };
      Object.assign(t, { lines: [], ask: [], ...(kind === 'talk' && { also: [] }) }); said = null; out.push(t); return;
    }
    if (!t) bad('this comes before the first @ header');
    if (mark === '&') { const [name, en] = cut(rest); if (!people[name]) bad(`${name} is not in talk-people.txt`); if (!en) bad('a role needs name | English'); (t.roles ??= {})[name] = en; }
    else if (mark === '?') { const [q, right, ...wrong] = cut(rest); if (wrong.length < 2 || wrong.some(x => !x) || !right) bad('a question needs one right answer and at least two wrong ones'); for (const s of [q, right, ...wrong]) if (hasJapanese(s)) ja(s, 'a question'); if (new Set([right, ...wrong]).size !== wrong.length + 1) bad('two answers are the same'); t.ask.push({ q, right, wrong }); }
    else if (mark === '=') { const [to, jp, en] = cut(rest); if (!en || !t.also) bad('another way to say it needs who it is for | Japanese | English'); t.also.push({ to, jp: ja(jp, 'another way to say it'), en }); }
    else if (mark === '~') t.note = rest;
    else if ('-+!'.includes(mark)) {
      if (said?.who !== YOU || kind !== 'talk') bad(`"${mark}" belongs under one of the learner's lines (${YOU}>)`); const [jp, en, why] = cut(rest); ja(jp, `"${mark}"`);
      if (mark === '-') { if (!en || !why) bad('a wrong answer needs Japanese | English | why not'); (said.wrong ??= []).push({ jp, en, why }); }
      else if (mark === '+') (said.or ??= []).push(jp); else { if (!en) bad('a key phrase needs Japanese | tip'); (said.key ??= []).push({ jp, tip: en }); }
    } else {
      const m = /^([^>|]+)>(.*)$/.exec(l); if (!m) bad(`this line isn't in the format: ${l}`); const who = m[1].trim(), [jp, en, feel, ...more] = cut(m[2]);
      if (!people[who]) bad(`${who} is not in talk-people.txt`); if (!en || more.length) bad('a line needs name> Japanese | English'); if (feel !== undefined && feel !== 'none' && !Object.hasOwn(REACTIONS, feel)) bad(`there is no reaction "${feel}"`); t.lines.push(said = { who, jp: ja(jp, 'a line'), en, ...(feel && { feel }) });
    }
  });
  close(); return out;
}
// Everything the app needs: { talks, radio, news, people, words }. Folders without these files simply have none.
export function loadTalks(dir, items, own = []) {
  const read = f => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8') : ''), people = parsePeople(read('talk-people.txt')), words = { ...parseWords(read('talk-words.txt')), ...parseWords(read('news-words.txt'), 'news-words.txt'), ...parseWords(read('brief-words.txt'), 'brief-words.txt'), ...parseWords(stationWords(dir), 'station-words.txt') }, vocab = new Map();
  for (const i of items) if (i.kind === 'vocab' || i.kind === 'phrase') for (const w of new Set([i.word || i.phrase, i.kana])) vocab.set(w, [...(vocab.get(w) || []), { kana: i.kana, pos: i.pos || '' }]);
  const memo = new Map(), J = s => link(s, vocab, words, memo), Q = s => (hasJapanese(s) && !/[a-z]{2}/i.test(s) ? J(s) : s), files = re => readdirSync(dir).filter(f => re.test(f)).sort((a, b) => b.localeCompare(a)), seen = new Set();
  const all = (re, kind, more = []) => [...files(re).flatMap(f => parseTalks(read(f), { kind, people, file: f })), ...more].map(t => {
    if (seen.has(t.id)) throw new Error(`${t.id} is used twice`); seen.add(t.id);
    return { ...t, lines: t.lines.map(l => ({ ...l, jp: J(l.jp), ...(l.wrong && { wrong: l.wrong.map(w => ({ ...w, jp: J(w.jp) })) }) })), ask: t.ask.map(a => ({ q: Q(a.q), right: Q(a.right), wrong: a.wrong.map(Q) })), ...(t.also && { also: t.also.map(a => ({ ...a, jp: J(a.jp) })) }) };
  });
  const news = loadNews(dir, { people, J, Q }); for (const t of news) { if (seen.has(t.id)) throw new Error(`${t.id} is used twice`); seen.add(t.id); }
  const briefs = loadBriefs(dir, { J }); for (const t of briefs) { if (seen.has(t.id)) throw new Error(`${t.id} is used twice`); seen.add(t.id); }
  return { station: loadStation(dir, { J }), briefs, news, talks: all(/^talks-.*\.txt$/, 'talk', own), radio: all(/^radio.*\.txt$/, 'radio'), people, words };
}
