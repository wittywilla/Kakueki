import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { abroadPlayer } from './abroad-kit.js';
import { TOPICS, GROUPS, WHO, topic, levelsOf } from '../client/abroad-topics.js';
import { ABROAD_QUESTS } from '../client/abroad-quests.js';
import { FACTS, SOURCES, NUMBERS } from '../client/abroad-facts.js';
import { PATHS } from '../client/abroad-path.js';
import { ABROAD_WORDS } from '../client/abroad-words.js';
import { QUESTS } from '../client/quests.js';
import { MADE_UP } from '../client/abroad-kit.js';
import { parseTokens, hasKanji, hasJapanese } from '../client/text.js';
import { loadContent } from '../server/content.js';
import { MANGA_WORDS } from '../client/manga-words.js';
import { FRAMES } from '../client/art.js';
import { PARTS, READY, readTable } from '../client/japanese-only.js';
import { wordHelp } from '../client/quest-words.js';
const content = loadContent('/nonexistent'), read = (src, at) => { for (const t of parseTokens(src)) for (const g of t.segs) assert.ok(g.r || !hasKanji(g.t), `${at}: no reading for ${g.t}`); };
const pick = a => a[Math.random() * a.length | 0], text = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('every topic has its phrases, a level and somewhere to belong', () => {
  assert.equal(new Set(TOPICS.map(t => t.id)).size, TOPICS.length);
  for (const t of TOPICS) {
    assert.ok(GROUPS[t.group], t.id); assert.match(t.for, /^[vml]+$/); read(t.jp, t.id); assert.ok(t.en && t.about && t.quest, t.id); assert.ok(levelsOf(t).length, t.id);
    assert.ok(content.stations.some(s => s.line === t.stop[0] && s.name === t.stop[1]), `${t.id}: no stop called ${t.stop.join('/')}`);
    for (const s of t.see) assert.ok(topic(s) || QUESTS.some(q => q.id === s) || content.stations.some(x => `${x.line}/${x.name}` === s), `${t.id}: nothing called ${s}`);
  }
  const used = new Set(TOPICS.map(t => t.stop.join('/'))); for (const s of content.stations.filter(s => ['VI', 'LV'].includes(s.line))) assert.ok(used.has(`${s.line}/${s.name}`), `${s.name} has no topic`);
});
test('phrases have a reading in kana, and notes explain their kanji', () => {
  const bare = [];
  for (const i of content.items.filter(i => ['VI', 'LV'].includes(i.level))) {
    assert.match(i.kana, /^[ぁ-ゖァ-ヺー、。！？・\s]+$/, i.phrase); assert.ok(i.register && i.note && i.en, i.phrase);
    // A word in a note is either in the phrase above it, or has its kana in brackets straight after.
    const left = i.note.replace(/[^\s.,:;"]*\s?[（(][ぁ-ゖァ-ヺー、。]+[）)]/g, ''); for (const m of left.matchAll(/[\u3400-\u9FFF]+/g)) if (![...m[0]].every(k => i.phrase.includes(k))) bare.push(`${i.phrase}: ${m[0]}`);
  }
  assert.equal(bare.join('\n'), '');
});
test('every fact has an official source, and a day it was checked', () => {
  const official = /(\.go\.jp|\.lg\.jp|\.metro\.tokyo\.jp|(pref|city|vill|town)\.[a-z.-]+\.jp|www\.jnto\.go\.jp|www\.japan\.travel|www\.gotokyo\.org|kyoto\.travel|www\.jp-bank\.japanpost\.jp|www\.kokusen\.go\.jp|soudanplus\.jp|www\.post\.japanpost\.jp|www\.houterasu\.or\.jp|www\.nenkin\.go\.jp|www\.ur-net\.go\.jp|telljp\.com|www\.since2011\.net|www\.jaf\.or\.jp)$/;
  for (const t of TOPICS) assert.ok(FACTS[t.id]?.length, `${t.id} has no facts`);
  for (const [id, list] of Object.entries(FACTS)) { assert.ok(topic(id), id); for (const [say, key, differs] of list) { assert.ok(SOURCES[key], `${id}: no source called ${key}`); assert.match(say, /[.?!]$/, say); if (differs) assert.doesNotMatch(differs, /\.$|^by /, differs); } }
  const used = new Set(Object.values(FACTS).flat().map(f => f[1]));
  for (const [k, [name, url, when]] of Object.entries(SOURCES)) { assert.ok(used.has(k), `${k} is never used`); assert.ok(name); assert.match(url, /^https:\/\//, k); assert.match(new URL(url).hostname, official, url); assert.match(when, /^20\d\d-\d\d-\d\d$/); const d = new Date(when + 'T00:00:00Z'); assert.ok(!isNaN(d) && d >= new Date('2026-12-31') && d < Date.now() + 2 * 864e5, `${k}: checked ${when}`); }
});
test('the emergency numbers are right, and on every page', () => {
  assert.deepEqual(NUMBERS.map(n => n.slice(0, 2)), [['119', 'Fire or ambulance'], ['110', 'Police'], ['118', 'Coast guard']]);
  assert.deepEqual(NUMBERS.map(n => n[3]), ['ひゃくじゅうきゅうばん', 'ひゃくとおばん', 'ひゃくじゅうはちばん']);
  assert.deepEqual([...levelsOf(topic('emergency'))].sort(), ['N1', 'N2', 'N3', 'N4', 'N5', 'NEW'], 'emergencies have something for everyone');
  const page = text('client/abroad.js'); assert.match(page, /never call 119 or 110 to practice/); for (const f of ['browse', 'topicPage', 'pathPage']) assert.ok(page.split(`function ${f}(`)[1].split('\nfunction ')[0].includes('numbers('), f);
  assert.ok(!/tel:/.test(page), 'a tap would make a real call');
});
test('paths only suggest: each leads to real topics, and nothing is ever locked', () => {
  for (const [k, p] of Object.entries(PATHS)) { const ids = p.parts.flatMap(x => x[1]); assert.equal(new Set(ids).size, ids.length, k); for (const id of ids) assert.ok(topic(id), `${k}: ${id}`); }
  assert.equal(PATHS.visit.parts.flatMap(x => x[1]).length, 10, 'it says ten things');
  const page = text('client/abroad.js'); assert.ok(!/disabled|locked/i.test(page.replace(/hidden or locked/g, ''))); // a topic is always a plain link
  for (const f of ['client/learn.js', 'client/stops.js', 'client/today.js', 'client/games.js', 'client/read.js', 'server/content.js', 'server/progress.js']) assert.ok(!/abroad-path|setting\('path'\)|settings\.path/.test(text(f)), `${f} looks at the path`);
});
test('the main course is in the same order as before', () => {
  const order = content.stations.map(s => s.line).filter((l, i, a) => l !== a[i - 1]); assert.deepEqual(order, ['KANA', 'N5', 'N4', 'N3', 'N2', 'N1', 'EK', 'TK', 'VI', 'LV']);
});
test('each part of a quest opens on its own, and every word in it can be tapped', async () => {
  const known = new Set(content.items.flatMap(i => (i.word ? [i.word] : i.kind === 'grammar' ? i.title.split('・') : []))), missing = new Set();
  const see = src => { for (const t of parseTokens(src)) if (!t.punct && !t.gloss && hasJapanese(t.surface) && !known.has(t.lemma) && !known.has(t.surface) && !MANGA_WORDS[t.surface] && !wordHelp(t.surface)) missing.add(t.surface); };
  for (const q of ABROAD_QUESTS) { assert.equal(q.home, '#/abroad/' + q.id.slice(2)); for (const [k, p] of Object.entries(q.parts)) {
    assert.match(p.level, /^(NEW|N[1-5])$/); assert.ok(FRAMES[p.room + '-room'], `${q.id}/${k}: no room called ${p.room}`); assert.ok(p.about && p.scene && p.how && p.art.length, `${q.id}/${k}`); let asked = 0;
    for (let i = 0; i < 60; i++) { const ask = (f, r) => async (...a) => { asked++; f?.(...a); return r(...a); }, s = { ...abroadPlayer({ read, id: q.id, see }), theme: k, pick, chance: p => Math.random() < p, shuffle: a => [...a].sort(() => Math.random() - .5), vary: (_, l) => pick(l), say: async (w, t) => { read(t, q.id); see(t); }, choose: ask(null, (x, os) => pick(os).v), blank: ask((x, t, os, a) => see(t.replace('＿＿', a)), () => true), form: ask(o => { assert.equal(o.facts[0], MADE_UP); for (const [ja, , os] of o.rows) { see(ja); os.forEach(see); } }, () => true), number: ask(o => see(o.line[1]), () => true) }; for (const f of ['letter', 'steps']) { const g = s[f]; s[f] = async o => { asked++; return g(o); }; } assert.equal(await q.play(s), k); }
    assert.ok(asked / 60 >= 1, `${q.id}/${k} asks nothing`);
  } }
  assert.equal([...missing].join(' '), '', 'add these to client/abroad-words.js: ' + [...missing].join(' '));
  for (const [w, en] of Object.entries(ABROAD_WORDS)) assert.ok(hasJapanese(w) && en, w);
});
test('a topic offered in Japanese only has every line of it in Japanese, with readings', async () => {
  const table = new Map(), twice = []; for (const p of PARTS) for (const [en, ja] of readTable((await import(`../client/abroad-ja-${p}.js`)).default)) { if (table.has(en)) twice.push(en); assert.ok(hasJapanese(ja), en); read(ja, en); table.set(en, ja); } assert.deepEqual(twice, []);
  const missing = new Set(), need = en => { if (en && /[A-Za-z]{2}/.test(en) && !table.has(en)) missing.add(en); };
  for (const id of READY) { const q = ABROAD_QUESTS.find(x => x.id === id); need(q.place); for (const [k, p] of Object.entries(q.parts)) { [p.about, p.how, p.scene, p.end[3]].forEach(need);
    for (let i = 0; i < 80; i++) await p.play({ theme: k, pick, chance: c => Math.random() < c, shuffle: a => [...a].sort(() => Math.random() - .5), vary: (_, l) => pick(l), say: async () => {}, setup: async t => need(t), choose: async (t, os) => { need(t); os.forEach(o => need(o.note)); return pick(os).v; }, blank: async (t, x, os, a, after) => { need(t); need(after.split('|')[1]); return true; },
      number: async o => { need(o.prompt); need(o.line[2]); return true; }, form: async o => { need(o.prompt); o.facts.forEach(need); return true; }, steps: async o => { need(o.prompt); need(o.why); return true; }, letter: async o => { for (const [t, os, why] of o.asks) { need(t); need(why); os.forEach(x => !x[1] && need(x[0])); } return true; } }); } }
  assert.equal([...missing].join('\n'), '');
  for (const f of ['scenes', 'abroad-tools', 'abroad']) for (const m of text(`client/${f}.js`).matchAll(/\b(?:T|read|ask|answer)\('((?:[^'\\]|\\.)+)'\)/g)) need(m[1].replace(/\\'/g, "'")); assert.equal([...missing].join('\n'), '');
});
test('every emergency phrase and call can be kept for offline', async () => {
  const { emergencyLines, LINKS } = await import('../client/abroad-links.js'), { S } = await import('../client/core.js'); S.content = content; S.items = new Map(content.items.map(i => [i.id, i])); const lines = (await emergencyLines()).map(l => l[0]);
  for (const want of ['救急です', '助けてください', '１１９番です。火事ですか、救急ですか。', '１１０番です。事件ですか、事故ですか。']) assert.ok(lines.includes(want), want); assert.ok(lines.length < 160, lines.length);
  for (const id of Object.keys(LINKS)) assert.ok(topic(id), id);
});
test('no practice form or call takes real details', () => { for (const f of ['client/abroad-tools.js', 'client/abroad-kit.js', 'client/abroad.js', 'client/abroad-path.js']) assert.ok(!/type: '(?!button|search)[a-z]+'|h\('textarea/.test(text(f)), f); });
test('the path you choose is saved by the server and by the phone app, and every file is kept for offline', () => {
  assert.match(text('server/carried.js'), /\bpath: 'string'/); for (const f of ['server/index.js', 'mobile/inside/study.js']) assert.match(text(f), /import \{ allowed\b.*carried\.js'/, f); // both keep the same settings
  const shell = text('client/sw.js'); assert.ok(shell.includes("'/japanese-only.js'")); for (const f of ['', '-art', '-facts', '-help', '-kit', '-trip-more', '-ja-trip', '-settle-more', '-ja-settle', '-life-more', '-ja-life', '-visit-more', '-ja-visit', '-links', '-ja-ui', '-ja-help', '-life', '-path', '-quests', '-settle', '-stamps', '-tools', '-topics', '-trip', '-visit', '-words']) assert.ok(shell.includes(`'/abroad${f}.js'`), f); assert.ok(shell.includes("'/abroad.css'"));
});
