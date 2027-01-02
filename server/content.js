import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { KANA, KANA_ROWS } from '../client/kana.js';
import { segments, hasKanji } from '../client/text.js';
import { readRelease, readMoves, arrivals } from './course.js';
import { loadTalks, parsePeople, parseTalks } from './talks.js';
import { loadPlaces } from './places.js';
import { addOwn, loadOwn } from './own.js';

let DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'content');
export const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
// The JLPT publishes no official lists. These are commonly cited study-list sizes per level, not cumulative.
export const REFERENCE = {
  vocab: { N5: 800, N4: 700, N3: 2250, N2: 2250, N1: 4000 },
  kanji: { N5: 100, N4: 200, N3: 350, N2: 350, N1: 1000 },
  grammar: { N5: 80, N4: 130, N3: 180, N2: 195, N1: 250 },
};
// vocab-n4.txt, vocab-n4-2.txt and so on are read in order, so levels can grow without touching older files.
const byNumber = (a, b) => (/-(\d+)\./.exec(a)?.[1] || 0) - (/-(\d+)\./.exec(b)?.[1] || 0);
const linesOf = base => readdirSync(DIR).filter(f => new RegExp(`^${base}(-\\d+)?\\.txt$`).test(f)).sort(byNumber).flatMap(lines);
const lines = f => readFileSync(join(DIR, f), 'utf8').split('\n').filter(l => l.trim());

function vocab(level) {
  const groups = [];
  for (const l of linesOf(`vocab-${level.toLowerCase()}`)) {
    if (l.startsWith('#')) { const [name, jp, romaji] = l.slice(1).trim().split('|'); groups.push({ name, jp, romaji, items: [] }); continue; }
    const [word, kana, pos, en] = l.split('|');
    groups.at(-1).items.push({ id: `v:${word}:${kana}`, kind: 'vocab', level, word, kana, pos, en });
  }
  return groups;
}
function kanji() {
  let level; const out = [];
  for (const l of linesOf('kanji')) {
    if (l.startsWith('#')) { level = l.slice(1).trim(); continue; }
    const [char, on, kun, en, strokes] = l.split('|');
    out.push({ id: 'k:' + char, kind: 'kanji', level, char, on: on ? on.split(',') : [], kun: kun ? kun.split(',') : [], en, strokes: +strokes });
  }
  return out.filter((k, i) => out.findIndex(x => x.char === k.char) === i);
}
function grammar() {
  let level, g; const out = [];
  for (const l of linesOf('grammar')) {
    if (l.startsWith('# ')) level = l.slice(2).trim();
    else if (l.startsWith('@ ')) { const [title, en] = l.slice(2).split('|'); g = { id: `g:${level}:${title}`, kind: 'grammar', level, title, en, body: '', examples: [] }; out.push(g); }
    else if (l.startsWith('- ')) { const [jp, tr, wrong] = l.slice(2).split('|'); g.examples.push({ jp, en: tr, wrong: wrong.split(',') }); }
    else g.body += (g.body ? ' ' : '') + l;
  }
  return out.filter((g, i) => out.findIndex(x => x.id === g.id) === i);
}
// Example sentences and notes for words, from examples-n5.txt, examples-n5-2.txt and so on. docs/CONTENT.md explains the format.
export function parseExamples(text, file = 'examples') {
  const out = new Map(); let entry, head;
  text.split('\n').forEach((raw, i) => {
    const l = raw.trim(), fail = why => { throw new Error(`${file} line ${i + 1}: ${why}`); }; if (!l || l.startsWith('#')) return;
    if (l.startsWith('@ ')) {
      const p = l.slice(2).split('|').map(s => s.trim()); if (p.length !== 2 || !p[0] || !p[1]) fail('a word should read "@ word|kana"');
      if (entry && !entry.examples.length && !entry.note) fail(`${head} above has no example and no note`);
      head = p.join('|'); const id = 'v:' + p.join(':'); if (out.has(id)) fail(`${head} appears twice`); out.set(id, entry = { examples: [], note: '', file, line: i + 1 });
    } else if (!entry) fail('start with a word, "@ word|kana"');
    else if (l.startsWith('- ')) {
      const p = l.slice(2).split('|').map(s => s.trim()), [jp, en] = p; if (p.length !== 2 || !jp || !en) fail('an example should read "- sentence|English"');
      if (!/^[^{}]*\{[^{}]+\}[^{}]*$/.test(jp)) fail('put {…} around the word being taught, once');
      const bare = segments(jp.replace(/[{}]/g, '')).find(s => !s.r && hasKanji(s.t)); if (bare) fail(`"${/[\u3400-\u9FFF]+/.exec(bare.t)[0]}" has a kanji with no reading. Write it as 漢字[かんじ]`);
      entry.examples.push({ jp, en });
    } else if (l.startsWith('! ')) { if (entry.note) fail(`${head} has two notes`); entry.note = l.slice(2).trim(); }
    else fail('a line should start with "@ ", "- " or "! "');
  });
  if (entry && !entry.examples.length && !entry.note) throw new Error(`${file} line ${entry.line}: ${head} has no example and no note`);
  return out;
}
function examples() {
  const out = new Map();
  for (const f of readdirSync(DIR).filter(f => /^examples-n[1-5](-\d+)?\.txt$/.test(f)).sort())
    for (const [id, e] of parseExamples(readFileSync(join(DIR, f), 'utf8'), f)) { if (out.has(id)) throw new Error(`${f} line ${e.line}: ${id.slice(2)} already has examples in ${out.get(id).file}`); out.set(id, e); }
  return out;
}
function phrases(file, level) {
  const groups = [];
  for (const l of lines(file)) {
    if (l.startsWith('# ')) { const p = l.slice(2).split('|'); if (p.length === 3) groups.push({ name: p[0], jp: p[1], romaji: p[2], items: [] }); continue; }
    const [phrase, kana, plain, en, register, note] = l.split('|');
    groups.at(-1).items.push({ id: `p:${level}:${phrase}`, kind: 'phrase', level, phrase, kana, plain, en, register, note });
  }
  return groups;
}
export function parseJourneys(text) {
  const out = []; let j, scene, last;
  const fail = l => { throw new Error('Bad journey line: ' + l); };
  for (const raw of text.split('\n')) {
    const l = raw.trim();
    if (!l || l.startsWith('//')) continue;
    if (l.startsWith('@ ')) {
      const [id, kind, title, kana, en, level, place, next] = l.slice(2).split('|').map(s => s.trim());
      j = { id, kind, title, kana, en, level: +level, place, next: next || null, scenes: {}, order: [] }; out.push(j);
    } else if (l.startsWith(':')) {
      const name = l.slice(1).trim();
      if (last && !last.steps.some(s => s.go || s.choices)) last.steps.push({ go: name });
      scene = last = { steps: [] }; j.scenes[name] = scene; j.order.push(name);
    } else if (l.startsWith('-> ')) { scene.steps.push({ go: l.slice(3).trim() }); }
    else if (l.startsWith('? ')) scene.steps.push({ ask: l.slice(2), choices: [] });
    else if (l.startsWith('* ')) {
      const [jp, en, go, grade, note] = l.slice(2).split('|').map(s => s.trim());
      const q = scene.steps.at(-1); if (!q?.choices) fail(l);
      q.choices.push({ jp, en, go, grade, note: note || '' });
    } else {
      const m = l.match(/^([^>|]*)> (.*)$/); if (!m) fail(l);
      const [jp, en] = m[2].split('|');
      scene.steps.push({ who: m[1].trim(), jp: jp.trim(), en: (en || '').trim() });
    }
    if (l.startsWith('@ ')) last = null;
  }
  return out;
}

// Splits a list into parts whose sizes differ by at most one.
const spread = (list, n) => Array.from({ length: n }, (_, i) => list.slice(Math.floor(i * list.length / n), Math.floor((i + 1) * list.length / n)));

export const CONTENT = DIR;
// What an owner has on top of the course, written by lessons.js into the folder it builds. The built-in course has no such file.
const readLayer = dir => { const f = join(dir, 'layer.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}; };
// A stop keeps the id it has in the built-in course, whatever an owner added before it or called it. It's the same stop by name, or else where most of its items went.
function keepIds(stations, was) {
  const left = new Map(was.map(s => [s.id, s])), name = s => `${s.line}/${s.name}`, got = new Map(), take = (s, w) => { got.set(s, w.id); left.delete(w.id); };
  for (const s of stations) { const w = [...left.values()].find(w => w.key === name(s)); if (w) take(s, w); }
  for (const s of stations) if (!got.has(s)) { const has = new Set(s.items), n = w => w.items.filter(i => has.has(i)).length, w = [...left.values()].filter(w => w.key.startsWith(s.line + '/')).sort((a, b) => n(b) - n(a))[0]; if (w && n(w) * 2 >= w.items.length) take(s, w); }
  const more = {}; for (const s of stations) s.id = got.get(s) || `${s.line}-x${(more[s.line] = (more[s.line] || 0) + 1)}`;
}
// Takes what an owner switched off out of sight. The words stay in the course, so whoever has started them keeps them.
function switchOff({ off = [], without = [] }, { stations, journeys, spoken }) {
  const shut = new Set(without), at = new Set(), away = []; for (let i = stations.length; i--;) if (off.includes(stations[i].id)) { at.add(`${stations[i].line}/${stations[i].name}`); stations.splice(i, 1); }
  for (let i = journeys.length; i--;) if (shut.has('j:' + journeys[i].id)) { away.push('j:' + journeys[i].id); journeys.splice(i, 1); } for (const j of journeys) if (shut.has('j:' + j.next)) j.next = null;
  for (const k of ['talks', 'radio', 'news', 'briefs']) if (spoken[k]) spoken[k] = spoken[k].filter(t => { const gone = shut.has('s:' + t.id) || (k !== 'radio' && k !== 'news' && at.has(t.stop)); if (gone) away.push('s:' + t.id); return !gone; }); return away;
}
export function loadContent(dataDir, dir = CONTENT) {
  DIR = dir;
  const items = [...KANA], stations = [], complete = {};
  const addStation = (line, g, ids, i) => stations.push({ id: `${line}-${String(i + 1).padStart(2, '0')}`, line, name: g.name, jp: g.jp, romaji: g.romaji, items: ids });

  for (const script of ['hiragana', 'katakana'])
    KANA_ROWS.forEach((row, i) => {
      const ks = KANA.filter(k => k.script === script && k.row === row);
      addStation('KANA', { name: `${script[0].toUpperCase() + script.slice(1)}: ${row} row`, jp: ks[0].char, romaji: row }, ks.map(k => k.id), i + (script === 'katakana' ? KANA_ROWS.length : 0));
    });

  const allK = kanji(), allG = grammar();
  let imported = { vocab: [], kanji: [] };
  const impFile = join(dataDir, 'imported.json');
  if (existsSync(impFile)) { const f = JSON.parse(readFileSync(impFile, 'utf8')); imported = f; Object.assign(complete, f.complete); }
  const seenV = new Set(), seenK = new Set(allK.map(k => k.char));
  const groupsBy = Object.fromEntries(LEVELS.map(l => [l, vocab(l)]));
  for (const l of LEVELS) for (const g of groupsBy[l]) g.items = g.items.filter(v => !seenV.has(v.id) && seenV.add(v.id));

  for (const level of LEVELS) {
    const groups = groupsBy[level];
    const extraV = imported.vocab.filter(v => v.level === level && !seenV.has(`v:${v.word}:${v.kana}`) && seenV.add(`v:${v.word}:${v.kana}`))
      .map(v => ({ id: `v:${v.word}:${v.kana}`, kind: 'vocab', pos: 'other', imported: true, ...v }));
    const extraK = imported.kanji.filter(k => k.level === level && !seenK.has(k.char) && seenK.add(k.char)).map(k => ({ id: 'k:' + k.char, kind: 'kanji', imported: true, ...k }));
    const ks = allK.filter(k => k.level === level), gs = allG.filter(g => g.level === level);
    const pools = groups.map(() => []); let late = [];
    for (const k of ks) { const at = groups.findIndex((g, i) => pools[i].length < 7 && g.items.some(v => v.word.includes(k.char))); at < 0 ? late.push(k) : pools[at].push(k); }
    for (const k of late) pools.reduce((a, b) => (b.length < a.length ? b : a)).push(k);
    const gParts = spread(gs, groups.length);
    groups.forEach((g, i) => {
      // Spread kanji and grammar between the words so each lesson is mixed.
      const n = Math.max(1, Math.round((g.items.length + pools[i].length + gParts[i].length) / 7));
      const parts = [spread(g.items, n), spread(pools[i], n), spread(gParts[i], n)];
      const ids = Array.from({ length: n }, (_, k) => parts.flatMap(p => p[k]).map(x => x.id));
      addStation(level, g, ids.flat(), i); stations.at(-1).lessons = ids;
      items.push(...g.items);
    });
    items.push(...ks, ...gs, ...extraV, ...extraK);
    const extras = [...extraV, ...extraK];
    for (let i = 0; i * 21 < extras.length; i++)
      addStation(level, { name: `More ${level}, part ${i + 1}`, jp: `${level} つづき ${i + 1}`, romaji: 'tsuzuki' }, extras.slice(i * 21, i * 21 + 21).map(x => x.id), groups.length + i);
  }
  // An entry for a word that isn't in the course is left unused, so renaming or removing a word never stops the course loading.
  const ex = examples(); for (const i of items) if (i.kind === 'vocab' && ex.has(i.id)) { const { examples, note } = ex.get(i.id); if (examples.length) i.examples = examples; if (note) i.note = note; }
  for (const [file, line] of [['ekimae.txt', 'EK'], ['tokyo.txt', 'TK'], ['visiting.txt', 'VI'], ['living.txt', 'LV']])
    phrases(file, line).forEach((g, i) => { items.push(...g.items); addStation(line, g, g.items.map(x => x.id), i); });
  for (const s of stations) if (!s.lessons) s.lessons = spread(s.items, Math.max(1, Math.round(s.items.length / 7)));
  const layer = readLayer(DIR); if (layer.stops) keepIds(stations, layer.stops);
  const builtIn = [...stations], people = existsSync(join(DIR, 'talk-people.txt')) ? parsePeople(readFileSync(join(DIR, 'talk-people.txt'), 'utf8')) : {}, own = loadOwn(DIR, { people, read: { examples: parseExamples, talks: parseTalks, journeys: parseJourneys } }), { kept, held } = addOwn(own.good, { items, stations, spread }); for (const s of stations) if (s.own && layer.credits?.[s.own]) s.credit = layer.credits[s.own];

  const journeys = readdirSync(DIR).filter(f => /^journeys.*\.txt$/.test(f)).sort().flatMap(f => parseJourneys(readFileSync(join(DIR, f), 'utf8'))); journeys.push(...kept.flatMap(o => o.journeys)); const spoken = loadTalks(DIR, items, kept.flatMap(o => o.talks)), away = switchOff(layer, { stations, journeys, spoken });
  const pitch = lines('pitch.txt').filter(l => !l.startsWith('#')).map(l => { const [word, kana, accent, en] = l.split('|'); return { word, kana, accent: +accent, en }; });
  const situations = JSON.parse(readFileSync(join(DIR, 'situations.json'), 'utf8'));
  const exams = {};
  for (const l of LEVELS) { const fs = readdirSync(join(DIR, 'exams')).filter(f => new RegExp(`^${l}(-\\d+)?\\.json$`, 'i').test(f)).sort(byNumber); if (fs.length) exams[l] = fs.flatMap(f => { const n = +(/-(\d+)/.exec(f)?.[1] || 1); return JSON.parse(readFileSync(join(DIR, 'exams', f), 'utf8')).questions.map(q => ({ ...q, paper: n < 3 ? n : 0 })); }); } // n5.json and n5-2.json are the practice papers. The rest only go into graded tests.

  // Learners on an older version are not sent back to finished stops for these. Anything not released yet counts as the next version.
  const release = readRelease(DIR), { versions } = release, version = versions.at(-1).version, since = {}, brought = new Set(items.filter(i => i.imported).map(i => i.id));
  for (const [id, v] of arrivals(builtIn, release, readMoves(DIR), version + 1)) if (v > 1 && !brought.has(id)) since[id] = v;
  const all = pack({ items, stations, places: loadPlaces(DIR), spoken, journeys, pitch, situations, reference: REFERENCE, complete, course: { version, versions, since }, ...(layer.notices?.length && { notices: layer.notices }), ...(layer.said && Object.keys(layer.said).length && { said: layer.said }) }, exams);
  Object.defineProperty(all, 'away', { value: away }); // stories and conversations that are switched off. They still exist, so nobody's progress counts as lost
  return Object.defineProperty(all, 'held', { value: [...own.held, ...held] }); // own lessons that were left out, and why. Hidden, so it's never sent or saved with the course
}
export function pack(publicData, exams) {
  const json = JSON.stringify(publicData);
  return { ...publicData, exams, byId: new Map([...publicData.items, ...(publicData.places || [])].map(i => [i.id, i])), json, etag: '"' + createHash('sha1').update(json).digest('hex') + '"' };
}
