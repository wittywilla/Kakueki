// What people say at My Station (content/station-*.txt). The format is explained in docs/CONTENT.md.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseTokens, hasJapanese } from '../client/text.js';
import { WHO } from '../client/station-life.js';
const LEVELS = ['NEW', 'N5', 'N4', 'N3', 'N2', 'N1'], cut = s => s.split('|').map(x => x.trim()), bare = jp => parseTokens(jp).some(t => t.segs.some(s => !s.r && /[\p{Script=Han}々〆ヶ[\]]/u.test(s.t)));
// What an exchange can depend on. Everything is optional, and everything given has to fit.
const WHEN = { do: /^[a-z]+(,[a-z]+)*$/, time: /^(morning|day|evening|night)(,(morning|day|evening|night))*$/, season: /^(spring|summer|autumn|winter)(,(spring|summer|autumn|winter))*$/, date: /^\d\d-\d\d(\.\.\d\d-\d\d)?$/, knows: /^[a-z-]+$/ }, FLAGS = ['first', 'came', 'again'];
export function parseStation(text, file = '') {
  const out = []; let t, opt, at; const bad = m => { throw new Error(`${file}, line ${at}: ${m}`); };
  const said = (s, n = 2) => { const a = cut(s); if (a.length < 2 || a.length > n || !a[1]) bad(n > 2 ? 'an answer needs Japanese | English, and maybe a word to remember' : 'a line needs Japanese | English'); if (!hasJapanese(a[0])) bad('a line needs Japanese'); if (bare(a[0])) bad(`every kanji needs its reading in [ ], in "${a[0]}"`); return { jp: a[0], en: a[1], ...(a[2] && { keep: /^[a-z-]+$/.test(a[2]) ? a[2] : bad('a word to remember is small letters only') }) }; };
  const close = () => { if (!t) return; const asks = t.steps.filter(s => s.pick); if (!t.steps.length || t.steps[0].pick) bad(`${t.id} should start with a line`); if (asks.length < 1 || asks.length > 2) bad(`${t.id} needs one or two choices`); if (asks.some(s => s.pick.length < 2 || s.pick.length > 3)) bad(`${t.id}: a choice needs two or three answers`); };
  text.split('\n').forEach((raw, i) => {
    const l = raw.trim(); if (!l || l.startsWith('//')) return; if (l[0] === '@') close(); at = i + 1; const rest = l.slice(1).trim();
    if (l[0] === '@') {
      const [id, who, lv, when = '', ...more] = cut(rest); if (!id || !who || !lv || more.length) bad('a header needs id | person | level, and maybe | when'); if (out.some(x => x.id === id)) bad(`${id} is used twice`); if (!WHO.includes(who)) bad(`nobody is called "${who}". People are ${WHO.join(', ')}`);
      const levels = lv.split(',').map(s => s.trim()); for (const x of levels) if (!LEVELS.includes(x)) bad(`there is no level "${x}"`); t = { id, who, levels, steps: [] }; opt = null;
      for (const w of when.split(/\s+/).filter(Boolean)) { const [k, v] = w.split(':'); if (v === undefined && FLAGS.includes(k)) t[k] = true; else if (WHEN[k]?.test(v)) (t.when ??= {})[k] = k === 'date' || k === 'knows' ? v : v.split(','); else bad(`"${w}" isn't something an exchange can depend on`); } out.push(t); return;
    }
    if (!t) bad('this comes before the first @ header');
    if (l[0] === '>') { t.steps.push(said(rest)); opt = null; } else if (l[0] === '-') { if (!t.steps.at(-1)?.pick) t.steps.push({ pick: [] }); t.steps.at(-1).pick.push(opt = said(rest, 3)); } else if (l[0] === '=') { if (!opt) bad('a reply belongs under an answer'); (opt.reply ??= []).push(said(rest)); } else bad(`this line isn't in the format: ${l}`);
  }); at = text.split('\n').length; close(); return out;
}
// J adds dictionary forms. Files are read in order of their names.
export function loadStation(dir, { J }) {
  const seen = new Set(), out = readdirSync(dir).filter(f => /^station-.*\.txt$/.test(f) && f !== 'station-words.txt').sort().flatMap(f => parseStation(readFileSync(join(dir, f), 'utf8'), f)), fix = l => ({ ...l, jp: J(l.jp) });
  for (const t of out) { if (seen.has(t.id)) throw new Error(`${t.id} is used twice in the station files`); seen.add(t.id); t.steps = t.steps.map(s => (s.pick ? { pick: s.pick.map(o => ({ ...fix(o), ...(o.reply && { reply: o.reply.map(fix) }) })) } : fix(s))); } return out;
}
export const stationWords = dir => (existsSync(join(dir, 'station-words.txt')) ? readFileSync(join(dir, 'station-words.txt'), 'utf8') : '');
