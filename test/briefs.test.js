import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadContent } from '../server/content.js';
import { parseBriefs } from '../server/briefs.js';
import { spokenIds } from '../server/course.js';
import { parseTokens, plain, hasJapanese } from '../client/text.js';
const c = loadContent('/nonexistent'), { briefs, words } = c.spoken, by = new Map(c.items.map(i => [i.id, i])), HIGH = ['N3', 'N2', 'N1'];
const wordsAt = s => s.items.map(id => by.get(id)).filter(i => i.kind === 'vocab'), has = b => new Set(b.lines.flatMap(l => parseTokens(l.jp).flatMap(t => [t.lemma, t.surface])));
test('every N3, N2 and N1 stop has news in brief, built from its own words', () => {
  const ids = spokenIds(c), total = {};
  for (const s of c.stations.filter(s => HIGH.includes(s.line))) { const b = briefs.find(b => b.stop === `${s.line}/${s.name}`); assert.ok(b, `${s.line} ${s.name}`); assert.ok(ids.includes(b.id)); const w = wordsAt(s), n = w.filter(i => has(b).has(i.word)).length, t = (total[s.line] ??= [0, 0]); t[0] += n; t[1] += w.length; assert.ok(n >= 5 && b.lines.length >= 3, `${b.id}: ${n} of ${w.length} words`); }
  for (const l of HIGH) assert.ok(total[l][0] / total[l][1] > .45, `${l}: ${total[l]}`); assert.equal(new Set(ids).size, ids.length);
  for (const b of briefs) assert.ok(c.stations.some(s => `${s.line}/${s.name}` === b.stop), `${b.stop} is not a stop`);
});
test('every word in the news in brief can be tapped', () => {
  const known = new Set([...c.items.flatMap(i => i.word ? [i.word, i.kana] : i.kind === 'grammar' ? i.title.split('・') : [i.phrase]), ...Object.keys(words), ...'は が を に で へ と も の や か ね よ な から まで より です でした ます だ'.split(' ')]), missing = new Set();
  for (const b of briefs) for (const l of b.lines) for (const t of parseTokens(l.jp)) if (!t.punct && !t.gloss && hasJapanese(t.surface) && !known.has(t.lemma) && !known.has(t.surface)) missing.add(t.surface);
  assert.deepEqual([...missing], []);
});
test('each item gives back one of the stop\'s words, and what is due comes first', () => {
  const src = readFileSync(new URL('../client/briefs.js', import.meta.url), 'utf8'), briefGaps = new Function('parseTokens', 'shuffle', src.slice(src.indexOf('export function briefGaps'), src.indexOf('const face')).replace('export ', '') + '; return briefGaps;')(parseTokens, x => [...x]);
  for (const b of briefs) { const w = wordsAt(c.stations.find(s => `${s.line}/${s.name}` === b.stop)), g = briefGaps(b, w); assert.ok(g.length >= 3, `${b.id}: ${g.length}`); for (const x of g) { assert.equal(plain(x.before) + x.t.surface + plain(x.after), plain(b.lines[x.i].jp)); assert.ok(x.wrong.length >= 2 && x.wrong.every(v => v.id !== x.v.id && v.word !== x.v.word), b.id); } const due = g.at(-1).v, again = briefGaps(b, w, { rank: v => (v.id === due.id ? 2 : 0) }); assert.ok(again.some(x => x.v.id === due.id), b.id); }
});
test('mistakes in a file are explained with a line number', () => {
  const bad = (t, re) => assert.throws(() => parseBriefs(t, { level: 'N1', file: 'briefs-n1.txt' }), re); assert.equal(parseBriefs('@ Actions\n猫[ねこ] です 。|A cat.', { level: 'N1' })[0].stop, 'N1/Actions');
  bad('猫[ねこ] です 。|A cat.', /line 1: this comes before/); bad('@ Actions\n猫 です 。|A cat.', /line 2: every kanji/); bad('@ Actions\n猫[ねこ] です 。', /needs Japanese \| English/); bad('@ A\n@ A', /twice/);
});
