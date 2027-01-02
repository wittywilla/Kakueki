// News in brief (content/briefs-*.txt): a few short items for a stop, built around its own words. The format is explained in docs/CONTENT.md.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseTokens, hasJapanese } from '../client/text.js';
const bare = jp => parseTokens(jp).some(t => t.segs.some(s => !s.r && /[\p{Script=Han}々〆ヶ[\]]/u.test(s.t)));
// Every stop has an id that stays the same as long as its name does.
// 'colours': the stop was spelled that way when the first answers were saved.
export const briefId = (level, stop) => `b-${level}-${stop}`.toLowerCase().replace('colors with', 'colours with').replace(/取り・引き/, 'tori-hiki').replace(/見・打ち/, 'mi-uchi').replace(/込む/, 'komu').replace(/再・未・不・非・無/, 'not').replace(/的・性・化/, 'teki').replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
export function parseBriefs(text, { level, file = '' }) {
  const out = []; let t; text.split('\n').forEach((raw, i) => {
    const l = raw.trim(), bad = m => { throw new Error(`${file}, line ${i + 1}: ${m}`); }; if (!l || l.startsWith('//')) return;
    if (l[0] === '@') { const stop = l.slice(1).trim(); if (!stop) bad('@ needs the name of a stop'); if (out.some(x => x.stop === `${level}/${stop}`)) bad(`${stop} is here twice`); out.push(t = { id: briefId(level, stop), level, stop: `${level}/${stop}`, en: stop, lines: [] }); return; }
    if (!t) bad('this comes before the first @ stop'); const [jp, en, ...more] = l.split('|').map(x => x.trim()); if (!en || more.length) bad('an item needs Japanese | English'); if (!hasJapanese(jp)) bad('an item needs Japanese'); if (bare(jp)) bad(`every kanji needs its reading in [ ], in "${jp}"`); t.lines.push({ jp, en });
  }); return out;
}
export const loadBriefs = (dir, { J }) => readdirSync(dir).filter(f => /^briefs-n\d\.txt$/.test(f)).sort((a, b) => b.localeCompare(a)).flatMap(f => (existsSync(join(dir, f)) ? parseBriefs(readFileSync(join(dir, f), 'utf8'), { level: f.slice(7, 9).toUpperCase(), file: f }) : [])).map(t => ({ ...t, lines: t.lines.map(l => ({ ...l, jp: J(l.jp) })) }));
