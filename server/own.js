// The owner's own lessons: one file each, in own/ beside the course files. A lesson has its own stop, its words, grammar, conversation and story.
// It's written in the same formats as the course, so the same code reads it. docs/CONTENT.md explains the format.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseTokens, hasJapanese, hasKanji } from '../client/text.js';

export const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'], SECTIONS = ['lesson', 'words', 'examples', 'grammar', 'talk', 'story'];
export const POS = ['n', 'vs', 'v1', 'v5', 'vk', 'adj-i', 'adj-na', 'adv', 'exp', 'pn', 'num', 'ctr', 'conj'];
// The rooms a conversation can happen in. Each is a picture in client/art.js.
export const ROOMS = ['home-room', 'diner-room', 'street-room', 'park-room', 'office-room', 'shrine-room', 'hall-room', 'clinic-room', 'pharmacy-room', 'post-room', 'koban-room', 'copier-room', 'konbini-in', 'konbini-till', 'supa-in', 'supa-till', 'station-till', 'station-gate', 'station-platform', 'train-in'];
export const MOST = { bytes: 200000, line: 2000, words: 200, grammar: 40, talks: 20, stories: 20 };
export const isOwn = f => /^own-[a-z0-9]{6}\.txt$/.test(f);
// Hidden letters that change which way text runs, and anything that looks like a web page's code.
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\ufff9-\uffff\ud800-\udfff]/, CODE = /<[a-z!/?]/i;
const lone = s => HIDDEN.test(s.replace(/[\ud800-\udbff][\udc00-\udfff]/g, ''));
const bare = jp => parseTokens(jp.replace(/[{}]/g, '')).some(t => t.segs.some(s => !s.r && /[\p{Script=Han}々〆ヶ[\]]/u.test(s.t)));
const cut = s => s.split('|').map(x => x.trim()), KANA = /^[ぁ-ゖァ-ヶー・、。〜～？！ 　]+$/;

// Takes the file apart. Each part keeps its place in the file, so a message about line 40 means line 40 of the whole lesson. Comments become empty lines.
export function sections(text, file = 'lesson') {
  const out = {}; let now = null;
  text.split('\n').forEach((raw, i) => {
    const bad = m => { throw new Error(`${file}, line ${i + 1}: ${m}`); }, l = raw.trim(), head = /^== *(\S+)$/.exec(l);
    if (raw.length > MOST.line) bad('this line is too long'); if (lone(raw)) bad('this line has hidden characters in it'); if (CODE.test(raw)) bad('this line has web page code in it. Lessons can only hold plain text');
    if (head) { now = head[1]; if (!SECTIONS.includes(now)) bad(`there is no part called "${now}"`); if (out[now]) bad(`"${now}" is here twice`); out[now] = Array(i + 1).fill(''); return; }
    if (!l || /^(\/\/|#)/.test(l)) { if (now) out[now].push(''); return; } if (!now) bad('a lesson starts with "== lesson"'); out[now].push(l);
  });
  if (!out.lesson) throw new Error(`${file}: this isn't a Kakueki lesson`); return out;
}
// Reads one lesson completely, or says what's wrong. `read` holds the course's own readers, which content.js passes in.
export function parseOwn(text, { file = 'lesson', people, read }) {
  if (Buffer.byteLength(text) > MOST.bytes) throw new Error(`${file}: a lesson can't be bigger than ${MOST.bytes / 1000} KB`);
  const parts = sections(text, file), head = {}, bad = (i, m) => { throw new Error(`${file}, line ${i + 1}: ${m}`); }, each = (k, f) => (parts[k] || []).forEach((l, i) => l && f(l, i)), body = k => (parts[k]?.some(Boolean) ? parts[k].join('\n') : '');
  each('lesson', (l, i) => { const [k, ...v] = cut(l); if (!['id', 'level', 'stop', 'after', 'by'].includes(k)) bad(i, `"${k}" isn't something a lesson has`); if (head[k]) bad(i, `"${k}" is here twice`); head[k] = v; });
  const id = head.id?.[0], level = head.level?.[0], [name, jp, romaji] = head.stop || [], after = head.after?.[0] || '', by = head.by?.[0] || '', miss = m => { throw new Error(`${file}: ${m}`); };
  if (!/^[a-z0-9]{6}$/.test(id || '')) miss('the lesson needs an id of six letters or numbers'); if (!LEVELS.includes(level)) miss(`there is no level "${level || ''}"`);
  if (!name || !jp || !romaji) miss('the stop needs a name | Japanese | romaji'); if (!hasJapanese(jp)) miss('the stop needs a Japanese name'); if ([name, jp, romaji, after, by].some(x => x.length > 80)) miss('that name is too long');
  const words = [], grammar = [], seen = new Set();
  each('words', (l, i) => {
    const p = cut(l), [word, kana, pos, en] = p, wid = `v:${word}:${kana}`; if (p.length !== 4 || p.some(x => !x)) bad(i, 'a word needs word | kana | type | meaning'); if (!hasJapanese(word)) bad(i, `"${word}" isn't Japanese`); if (!KANA.test(kana)) bad(i, `"${kana}" should be in kana`);
    if (!POS.includes(pos)) bad(i, `there is no type "${pos}"`); if (/[[\]{}:]/.test(word + kana)) bad(i, 'a word can\'t have brackets or a colon in it'); if (seen.has(wid)) bad(i, `${word} is here twice`); seen.add(wid); words.push({ id: wid, kind: 'vocab', level, word, kana, pos, en, own: true });
  });
  const examples = body('examples') ? read.examples(body('examples'), file) : new Map(); for (const [wid, e] of examples) if (!seen.has(wid)) bad(e.line - 1, `${wid.slice(2).replace(':', ' (') + ')'} isn't one of this lesson's words`);
  let g; each('grammar', (l, i) => {
    if (l.startsWith('@')) { const p = cut(l.slice(1)); if (p.length !== 2 || !p[0] || !p[1]) bad(i, 'a grammar point needs pattern | meaning'); if (grammar.some(x => x.title === p[0])) bad(i, `${p[0]} is here twice`); grammar.push(g = { id: `g:${level}:${p[0]}`, kind: 'grammar', level, title: p[0], en: p[1], body: '', examples: [], own: true, line: i }); return; }
    if (!g) bad(i, 'this comes before the first @ pattern'); if (!l.startsWith('- ')) { g.body += (g.body ? ' ' : '') + l; return; }
    const p = cut(l.slice(2)), wrong = (p[2] || '').split(',').map(x => x.trim()), gap = /^[^{}]*\{([^{}]+)\}[^{}]*$/.exec(p[0] || ''); if (p.length !== 3 || !p[1]) bad(i, 'an example needs sentence | English | three wrong answers'); if (!gap) bad(i, 'put {…} around the part to test, once'); if (bare(p[0])) bad(i, `every kanji needs its reading in [ ], in "${p[0]}"`);
    if (wrong.length !== 3 || wrong.some(x => !x)) bad(i, 'an example needs three wrong answers'); if (new Set([gap[1].trim(), ...wrong]).size !== 4) bad(i, 'two of the answers are the same'); g.examples.push({ jp: p[0], en: p[1], wrong });
  });
  for (const x of grammar) { if (!x.body) bad(x.line, `${x.title} needs an explanation`); if (!x.examples.length) bad(x.line, `${x.title} needs an example`); delete x.line; }
  if (!words.length && !grammar.length) miss('the lesson needs at least one word or grammar point');
  const named = (list, what) => { for (const x of list) if (!new RegExp(`^own-${id}(-[a-z0-9]{1,8})?$`).test(x.id)) miss(`the ${what} "${x.id}" should be called own-${id}`); return list; };
  const talks = named(body('talk') ? read.talks(body('talk'), { kind: 'talk', people, file }) : [], 'conversation'), story = () => { try { return read.journeys(body('story')); } catch (e) { throw e instanceof TypeError ? new Error(`${file}: the story has a line before its title or its first part`) : e; } }, journeys = named(body('story') ? story() : [], 'story');
  for (const t of talks) { if (t.level !== level || t.stop !== `${level}/${name}`) miss(`the conversation "${t.en}" should be at ${level}/${name}`); if (!ROOMS.includes(t.scene)) miss(`there is no picture "${t.scene}"`); for (const who of [...t.lines.map(l => l.who), ...Object.keys(t.roles || {})]) if (!Object.hasOwn(people, who)) miss(`${who} is not in talk-people.txt`); }
  for (const j of journeys) {
    const say = m => miss(`the story "${j.en}" ${m}`); if (j.order.some(k => !k || k in {})) say('has a part with a name that can\'t be used'); const lines = Object.values(j.scenes).flatMap(s => s.steps); if (journeys.filter(x => x.id === j.id).length > 1) say('is here twice'); if (j.kind !== 'story') say('should be of the kind "story"'); if (!j.title || !j.kana || !j.en || !j.place || ![1, 2, 3, 4, 5].includes(j.level)) say('needs a title, kana, English, a level from 1 to 5 and a place'); if (j.next) say('can\'t be followed by another');
    if (!lines.some(x => x.jp)) say('has no lines');
    for (const x of lines) {
      if (x.jp !== undefined && (!x.jp || !x.en)) say('has a line with no Japanese or no English'); if (x.jp && bare(x.jp)) say(`has a kanji with no reading, in "${x.jp}"`); if (x.go && !Object.hasOwn(j.scenes, x.go)) say(`goes to "${x.go}", which isn't there`); if (!x.choices) continue;
      if (!x.ask || x.choices.length < 2) say('has a question with fewer than two answers'); if (!x.choices.some(c => c.grade === 'good')) say('has a question with no good answer');
      for (const c of x.choices) { if (!c.jp || !c.en || !['good', 'okay', 'oops'].includes(c.grade)) say('has an answer with something missing'); if (bare(c.jp)) say(`has a kanji with no reading, in "${c.jp}"`); if (!Object.hasOwn(j.scenes, c.go)) say(`has an answer that goes to "${c.go}", which isn't there`); }
    }
  }
  for (const [k, n] of [['words', words.length], ['grammar', grammar.length], ['talks', talks.length], ['stories', journeys.length]]) if (n > MOST[k]) miss(`that's too many ${k} for one lesson. The most is ${MOST[k]}`);
  return { id, level, name, jp, romaji, after, by, words, examples, grammar, talks, journeys };
}
// Every lesson in the folder. One that can't be read is left out and listed, so it never holds back the rest of the course.
export function loadOwn(dir, opt) {
  const at = join(dir, 'own'), good = [], held = []; if (!existsSync(at)) return { good, held };
  for (const f of readdirSync(at).filter(isOwn).sort()) try { const o = parseOwn(readFileSync(join(at, f), 'utf8'), { ...opt, file: f }); if (`own-${o.id}.txt` !== f) throw new Error(`${f}: its id is ${o.id}`); good.push(o); } catch (e) { held.push({ file: f, why: e.message }); }
  return { good, held };
}
// Adds them to a course that's otherwise complete. Nothing in the built-in course moves: its stops keep their ids, their words and their grammar.
// A word the course already has is shared, so what someone knows about it counts in both places.
export function addOwn(own, { items, stations, spread }) {
  const byId = new Map(items.map(i => [i.id, i])), held = [], kept = [], taken = (o, n) => stations.some(s => s.line === o.level && s.name === n);
  for (const o of own) {
    // Two stops can't share a name. If an update brings one that's already here, the owner's lesson stays and gets a number. Saving a new one under a name that's taken is refused.
    if (taken(o, o.name)) { held.push({ file: `own-${o.id}.txt`, why: `There's already a stop called "${o.name}" on the ${o.level} line.`, renamed: true }); let n = 2; while (taken(o, `${o.name} (${n})`)) n++; o.name += ` (${n})`; for (const t of o.talks) t.stop = `${o.level}/${o.name}`; }
    const take = i => { const e = o.examples.get(i.id), had = byId.get(i.id); if (!had) { items.push(i); byId.set(i.id, i); } const to = had || i; if (e?.examples.length) to.examples = [...(to.examples || []), ...e.examples]; if (e?.note && !to.note) to.note = e.note; return to.id; };
    const w = o.words.map(take), g = o.grammar.map(take), n = Math.max(1, Math.round((w.length + g.length) / 7)), a = spread(w, n), b = spread(g, n), lessons = a.map((x, k) => [...x, ...b[k]]), line = stations.filter(s => s.line === o.level), at = line.find(s => s.name === o.after && !s.own) || line.at(-1);
    let to = stations.indexOf(at) + 1; while (stations[to]?.own && stations[to].line === o.level) to++; // lessons after the same stop stay in order
    stations.splice(to, 0, { id: `${o.level}-${o.id}`, line: o.level, name: o.name, jp: o.jp, romaji: o.romaji, items: lessons.flat(), lessons, own: o.id }); kept.push(o);
  }
  return { kept, held };
}
