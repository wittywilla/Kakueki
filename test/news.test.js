import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../server/content.js';
import { parseNews, TOPICS } from '../server/news.js';
import { spokenIds } from '../server/course.js';
import { parseTokens, plain, hasJapanese } from '../client/text.js';
const c = loadContent('/nonexistent'), { news, people, words } = c.spoken, LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
test('every topic has an article at every level, and each can be saved', () => {
  for (const l of LEVELS) for (const t of TOPICS) assert.ok(news.some(n => n.level === l && n.topic === t), `${l} ${t}`);
  const ids = spokenIds(c); for (const n of news) assert.ok(ids.includes(n.id), n.id); assert.equal(new Set(ids).size, ids.length);
});
test('every question has an answer in the article, and every topic has answers to borrow', () => {
  for (const n of news) { assert.ok(n.ask.length >= 3, n.id); assert.ok(n.talk.say.length >= 3, n.id); assert.ok(n.lines[0].p, n.id); for (const a of n.ask) { assert.ok(n.lines[a.at], n.id); assert.ok(!a.wrong.includes(a.right)); } assert.ok(n.lines.length >= 6, n.id); }
});
test('every word in the newspaper can be tapped', () => {
  const known = new Set([...c.items.flatMap(i => i.word ? [i.word, i.kana] : i.kind === 'grammar' ? i.title.split('・') : [i.phrase]), ...Object.keys(words), ...'は が を に で へ と も の や か ね よ な から まで より です でした ます だ'.split(' ')]), missing = new Set();
  for (const n of news) for (const s of [n.title, ...n.lines.map(l => l.jp), ...n.heads.map(l => l.jp), ...(n.chart ? [n.chart.jp, ...n.chart.rows.map(r => r.jp)] : []), n.talk.jp, ...n.talk.say.map(x => x.jp), ...n.ask.flatMap(a => [a.q, a.right, ...a.wrong])]) for (const t of parseTokens(s)) if (!t.punct && !t.gloss && hasJapanese(t.surface) && !known.has(t.lemma) && !known.has(t.surface)) missing.add(`${n.id} ${t.surface}`);
  assert.deepEqual([...missing], []);
});
test('articles give back words to practise, each with at least two others to choose from', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../client/news.js', import.meta.url), 'utf8'), byWord = new Map(c.items.filter(i => i.word).map(i => [i.word, i]));
  const gaps = new Function('parseTokens', 'plain', 'PARTICLES', 'shuffle', src.slice(src.indexOf('export function gaps'), src.indexOf('export function playNews')).replace('export ', '') + '; return gaps;')(parseTokens, plain, new Set('は が を に で へ と も の'.split(' ')), x => x);
  for (const n of news) { const g = gaps(n, { byWord }); assert.ok(g.length >= 2, `${n.id}: ${g.length}`); for (const x of g) { assert.equal(plain(x.before) + plain(x.s) + plain(x.after), plain(n.lines[x.i].jp)); assert.ok(x.wrong.length >= 2 && !x.wrong.some(w => w.s === x.s)); } }
});
test('mistakes in a file are explained with a line number', () => {
  const head = '@ w-x | N5 | Food | News | 猫[ねこ] | The cat | street-room | ハナ\n', rest = '猫[ねこ] です 。|A cat.\n?1 Q | a | b | c\n* 猫[ねこ] は ？|Cats?\n+ はい 。|Yes.\n+ いいえ 。|No.\n', bad = (t, re) => assert.throws(() => parseNews(t, { people, file: 'news-n5.txt' }), re);
  assert.equal(parseNews(head + rest, { people }).length, 1); bad(head.replace('Food', 'Sport') + rest, /line 1: there is no topic "Sport"/); bad(head + rest.replace('猫[ねこ] です', '猫 です'), /line 2: every kanji needs its reading/); bad(head + rest.replace('?1', '?9'), /there is no sentence 9/); bad(head + rest.replace('?1', '?'), /starts with the number/); bad(head + rest.split('*')[0], /needs a topic/);
});
test('N1 has several articles on every topic', () => { for (const t of new Set(news.map(n => n.topic))) assert.ok(news.filter(n => n.level === 'N1' && n.topic === t).length >= 5, t); });
