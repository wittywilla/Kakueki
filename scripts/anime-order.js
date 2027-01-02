// Writes client/anime-order.js: the order of the series from easiest to hardest, from the tables in docs/ANIME-SERIES.md, and how each one is watched, from client/anime/series.txt.
// Run it after changing a title or a step, or an @ watch or @ after line: node scripts/anime-order.js
import { readFileSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import { parseStories } from '../client/story-text.js';
export function orderFrom(text = readFileSync(new URL('../docs/ANIME-SERIES.md', import.meta.url), 'utf8')) {
  const out = {}; let level = null; for (const line of text.split('\n')) {
    const head = /^## (New to Japanese|N[1-5])\s*$/.exec(line), row = /^\| (\d+) \| ([^|]+) \|/.exec(line); if (/^## /.test(line)) level = head ? (head[1].startsWith('New') ? 'NEW' : head[1]) : null; if (head) out[level] = [];
    if (row && level) { if (+row[1] !== out[level].length + 1) throw new Error(`${level}: step ${row[1]} is out of order.`); out[level].push(row[2].trim()); }
  } return out;
}
// Only what's out of the ordinary: a series that isn't here is watched in order, and comes after nothing.
export function watchFrom(text = readFileSync(new URL('../client/anime/series.txt', import.meta.url), 'utf8')) {
  const { series, problems } = parseStories(text); if (problems.length) throw new Error(`client/anime/series.txt, line ${problems[0].line}: ${problems[0].message}`);
  return Object.fromEntries(series.filter(s => s.watch === 'any order' || s.after).map(s => [s.id, { ...(s.watch === 'any order' && { any: true }), ...(s.after && { after: s.after }) }]));
}
export const file = (o, w) => `// The order of the series in each level, from easiest to hardest, and the series that aren't simply watched in order. Made by scripts/anime-order.js from docs/ANIME-SERIES.md and client/anime/series.txt, so change it there.\nexport const ORDER = {\n${Object.entries(o).map(([l, t]) => `  ${l}: [\n${t.map(x => '    ' + JSON.stringify(x) + ',\n').join('')}  ],\n`).join('')}};\nexport const WATCH = {${Object.entries(w).map(([id, x]) => `\n  ${JSON.stringify(id)}: ${JSON.stringify(x)},`).join('')}${Object.keys(w).length ? '\n' : ''}};\n`;
if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(new URL('../client/anime-order.js', import.meta.url), file(orderFrom(), watchFrom()));
