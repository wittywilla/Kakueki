// 駅前新聞, the newspaper (content/news-*.txt). The format is explained in docs/CONTENT.md.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseTokens, hasJapanese } from '../client/text.js';
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
export const TOPICS = ['Food', 'Trains', 'Seasons', 'Animals', 'Work', 'Technology', 'Our town', 'Language'];
const cut = s => s.split('|').map(x => x.trim());
const bare = jp => parseTokens(jp).some(t => t.segs.some(s => !s.r && /[\p{Script=Han}々〆ヶ[\]]/u.test(s.t)));
export function parseNews(text, { people, file = '' }) {
  const out = []; let t, at, fresh = true;
  const bad = m => { throw new Error(`${file}, line ${at}: ${m}`); }, ja = (s, what) => { if (!s || !hasJapanese(s)) bad(`${what} needs Japanese`); if (bare(s)) bad(`every kanji needs its reading in [ ], in "${s}"`); return s; };
  const pair = (s, what) => { const [jp, en, ...more] = cut(s); if (!en || more.length) bad(`${what} needs Japanese | English`); return { jp: ja(jp, what), en }; };
  const close = () => {
    if (!t) return; if (!t.lines.length) bad(`${t.id} has no text`); if (!t.ask.length) bad(`${t.id} needs a question`); if (!t.talk || t.talk.say.length < 2) bad(`${t.id} needs a topic to talk about (*) with at least two sample answers (+)`);
    for (const a of t.ask) if (!t.lines[a.at]) bad(`${t.id}: there is no sentence ${a.at + 1} to answer "${a.q}"`); if (t.chart && t.chart.rows.length < 2) bad(`${t.id}: a chart needs at least two rows`);
  };
  text.split('\n').forEach((raw, i) => {
    const l = raw.trim(); at = i + 1; if (!l) { fresh = true; return; } if (l.startsWith('//')) return; const mark = l[0], rest = l.slice(1).trim();
    if (mark === '@') {
      close(); const p = cut(rest); if (p.length !== 8 || p.some(x => !x)) bad('a header needs 8 parts: id | level | topic | section | headline | English headline | picture | writer');
      const [id, level, topic, section, title, en, scene, by] = p; if (out.some(x => x.id === id)) bad(`${id} is used twice`); if (!LEVELS.includes(level)) bad(`there is no level "${level}"`); if (!TOPICS.includes(topic)) bad(`there is no topic "${topic}"`); if (!people[by]) bad(`${by} is not in talk-people.txt`);
      out.push(t = { id, level, topic, section, title: ja(title, 'the headline'), en, scene, by, lines: [], heads: [], ask: [] }); fresh = true; return;
    }
    if (!t) bad('this comes before the first @ header');
    if (l.startsWith('%%')) { const [jp, en, unit] = cut(l.slice(2)); if (!en) bad('a chart needs a title | English | unit'); t.chart = { jp: ja(jp, 'a chart title'), en, unit: unit || '', at: t.lines.length, rows: [] }; }
    else if (mark === '%') { const [jp, en, n] = cut(rest); if (!t.chart || !en || !(Number(n) >= 0) || !n) bad('a chart row needs a label | English | number, under a %% title'); t.chart.rows.push({ jp: ja(jp, 'a chart label'), en, n: Number(n) }); }
    else if (mark === '#') { t.heads.push({ at: t.lines.length, ...pair(rest, 'a subheading') }); fresh = true; }
    else if (mark === '?') {
      const m = /^(\d+)\s+(.*)$/.exec(rest); if (!m) bad('a question starts with the number of the sentence that answers it, such as ?3'); const [q, right, ...wrong] = cut(m[2]);
      if (!right || wrong.length < 2 || wrong.some(x => !x)) bad('a question needs one right answer and at least two wrong ones'); for (const s of [q, right, ...wrong]) if (hasJapanese(s)) ja(s, 'a question'); if (new Set([right, ...wrong]).size !== wrong.length + 1) bad('two answers are the same'); t.ask.push({ at: m[1] - 1, q, right, wrong });
    } else if (mark === '*') t.talk = { ...pair(rest, 'a topic'), say: [] };
    else if (mark === '+') { if (!t.talk) bad('a sample answer comes after its topic (*)'); t.talk.say.push(pair(rest, 'a sample answer')); }
    else if (mark === '~') t.note = rest;
    else { t.lines.push({ who: t.by, ...pair(l, 'a sentence'), ...(fresh && { p: 1 }) }); fresh = false; }
  });
  close(); return out;
}
// J adds dictionary forms, as it does for the conversations.
export function loadNews(dir, { people, J, Q }) {
  const files = readdirSync(dir).filter(f => /^news-n.*\.txt$/.test(f)).sort((a, b) => b.localeCompare(a)), two = o => ({ ...o, jp: J(o.jp) });
  return files.flatMap(f => parseNews(existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8') : '', { people, file: f })).map(t => ({ ...t, title: J(t.title), lines: t.lines.map(two), heads: t.heads.map(two), ask: t.ask.map(a => ({ ...a, q: Q(a.q), right: Q(a.right), wrong: a.wrong.map(Q) })), talk: { ...two(t.talk), say: t.talk.say.map(two) }, ...(t.chart && { chart: { ...two(t.chart), rows: t.chart.rows.map(two) } }) }));
}
