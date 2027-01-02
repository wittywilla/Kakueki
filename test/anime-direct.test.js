// The direct English of the anime: every word that's spoken lights something, and nobody's mouth goes missing.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { DIRECT, addDirect, keyOf, parseDirect } from '../client/anime-direct.js'; import { ANIME } from '../client/anime-list.js'; import { paired, parseStories } from '../client/story-text.js'; import { parseTokens } from '../client/text.js';
const read = f => readFileSync(new URL('../client/anime/' + f, import.meta.url), 'utf8'), files = readdirSync(new URL('../client/anime/direct/', import.meta.url)).map(f => f.replace('.txt', ''));
const lines = m => { const out = []; const walk = o => { if (Array.isArray(o)) return o.forEach(walk); if (!o || typeof o !== 'object') return; if (o.t === 'say' || o.t === 'talk') out.push(o); Object.values(o).forEach(walk); }; walk(m); return out; };
// These stay with the word before them, so they have no English of their own.
const WITH = /^(は|が|を|か|の|に|と|で|も|へ|ね|よ)$/;
test('each file is listed, and belongs to a series', () => { assert.deepEqual(files.sort(), [...DIRECT].sort()); for (const s of DIRECT) assert.ok(ANIME.some(a => a.series === s), s); });
test('every spoken word has English of its own', () => {
  for (const s of DIRECT) { const src = read(`direct/${s}.txt`), used = new Set(), all = parseDirect(src), bad = [];
    for (const a of ANIME.filter(a => a.series === s && ['NEW', 'N5'].includes(a.level))) { const m = parseStories(read(a.file)).stories[0]; addDirect(m, src);
      for (const l of lines(m)) { const k = keyOf(l.jp); if (all.has(k)) { used.add(k); try { paired(all.get(k), l.jp, 300); } catch (e) { bad.push(`${k}: ${e.message}`); continue; } }
        const at = (l.direct || l).at || [], dark = parseTokens(l.jp).filter((t, n) => !t.punct && !WITH.test(t.surface) && !at.some(([, of]) => of?.includes(n))).map(t => t.surface); if (dark.length) bad.push(`${a.file} ${k}: ${dark.join(' ')}`); } }
    assert.deepEqual(bad, [], s); assert.deepEqual([...all.keys()].filter(k => !used.has(k)), [], s + ': lines that aren\'t in any episode'); }
});
test('words that aren\'t said are in parentheses', () => {
  for (const s of DIRECT) for (const [k, en] of parseDirect(read(`direct/${s}.txt`))) { const loose = en.replace(/\{[^}]*\}/g, ' ').replace(/\([^)]*\)/g, ' ').match(/[A-Za-z]+/g)?.filter(w => !/^(am|is|are|to|down|of|on|it|for|I)$/i.test(w)) || []; assert.deepEqual(loose, [], `${k}: ${en}`); }
});
