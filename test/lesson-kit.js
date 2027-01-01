// Shared by the lesson tests: stand-ins for a browser, a learner to play as, and the checks every lesson must pass.
import assert from 'node:assert/strict'; import { loadContent } from '../server/content.js';
globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {}; globalThis.Audio ??= class {}; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
// Just enough of the page to build a question and read its words back.
globalThis.Node ??= class {}; class El extends Node { constructor(t) { super(); this.tag = t; this.kids = []; this.dataset = {}; this.style = {}; this.attrs = {}; } append(...k) { this.kids.push(...k); } replaceChildren() { this.kids = []; } setAttribute(k, v) { this.attrs[k] = v; } addEventListener() {} get textContent() { return this.kids.map(k => k.textContent ?? String(k)).join(''); } }
globalThis.document = { addEventListener() {}, documentElement: new El('html'), createElement: t => new El(t), createElementNS: (_, t) => new El(t) };
const { S } = await import('../client/core.js'), lesson = await import('../client/lesson.js'), { explain, family } = await import('../client/drills.js');
export const content = JSON.parse(loadContent('/nonexistent').json); S.content = content; S.items = new Map(content.items.map(i => [i.id, i])); S.byWord = new Map(); for (const i of content.items) if (i.kind === 'vocab') for (const w of [i.word, i.kana]) if (!S.byWord.has(w)) S.byWord.set(w, i);
export { S, lesson, explain, family };
const ORDER = ['KANA', 'N5', 'N4', 'N3', 'N2', 'N1', 'EK', 'TK'];
// Someone who has done every stop before this one.
export function knowsUpTo(station, s = 5) { S.cards = new Map(); const before = content.stations.slice(0, content.stations.indexOf(station)).filter(x => ORDER.indexOf(x.line) <= ORDER.indexOf(station.line)); for (const id of before.flatMap(x => x.items)) know(id, s); }
export const know = (item, s = 5, more = {}) => { for (const skill of ['recognise', 'produce']) S.cards.set(item + '\n' + skill, { item, skill, s, d: 5, rating: 3, reps: 2, lapses: 0, last: Date.now() - 864e5, due: Date.now() + 864e5, ...more }); };
export const typed = q => !!(q.accept || q.ime);
const words = x => (x instanceof El ? x.textContent : String(x ?? ''));
export const sane = (t, where) => assert.ok(!/undefined|null|NaN|\[object|[{}]|=:/.test(t), `${where}: ${t}`);
// Checks one question, including what it says about every wrong answer. Returns how many wrong answers it checked.
export function check(q, where) {
  const at = `${where} [${q.kind}]`; assert.ok(q.title && q.kind, at); sane(q.title, at); if (q.prompt) sane(words(q.prompt()), at); let n = 0;
  const why = (given, part) => { const w = explain(q, given).map(words), all = w.join(' ').trim(); assert.ok(all.length > 8, `${at}: nothing to say about ${words(given?.node ?? given)}`); sane(all, at); n++; };
  if (q.options) { assert.ok(q.options.length >= 3, `${at}: too few choices`); assert.equal(q.options.filter(o => o.ok).length, 1, `${at}: one right answer`); const shown = q.options.map(o => words(o.node)); assert.equal(new Set(shown).size, shown.length, `${at}: two choices look the same: ${shown}`); for (const o of q.options) if (!o.ok) why(o); }
  else if (q.tiles) { if (q.spare) { const c = q.answer.split(''); assert.ok(q.check([...q.answer]), at); why([...q.answer].reverse()); } else { assert.ok(q.check(q.tiles.map(t => t.t)), `${at}: the right order must be right`); assert.ok(q.tiles.length > 1, at); if (q.want?.length > 2) why([...q.want].reverse()); } }
  else if (q.pairs) { assert.ok(q.pairs.length >= 3, at); const b = q.pairs.map(p => words(p.b())); assert.equal(new Set(b).size, b.length, `${at}: two pairs match each other: ${b}`); for (const p of q.pairs) for (const o of q.pairs) if (p !== o) { sane(p.why(o), at); n++; } }
  else { assert.ok(typed(q), at); why(undefined); why('ぺぺ'); if (q.accept) assert.ok(q.accept.length && q.accept.every(Boolean), at); }
  return n;
}
// Plays a lesson through. right(n) says whether the nth answer is right.
export function run(items, { talk = false, right = () => true } = {}) {
  const p = lesson.plan(items, { talk }), out = []; let n = 0; for (const [at, step] of p.steps.entries()) { const q = lesson.ready(step, p.ctx, p.steps[at + 1]); if (!q) continue; lesson.shown(p.ctx, q); out.push(q); if (q.item) lesson.answered(p.ctx, q.item, right(n++)); } return { ...p, out };
}
export const lessonsOf = (...lines) => content.stations.filter(s => lines.includes(s.line)).flatMap(s => s.lessons.map((ids, n) => ({ station: s, n, items: ids.map(id => S.items.get(id)), where: `${s.id} lesson ${n + 1}` })));
// What must hold for every lesson in the course.
export function everyLesson(...lines) {
  let wrong = 0, pairs = 0, next = 0; const kinds = new Map(); let at = null;
  for (const l of lessonsOf(...lines)) {
    if (at !== l.station) { knowsUpTo(at = l.station); S.settings = { typing: 'advanced' }; }
    const { out, line } = run(l.items, { right: n => n % 4 !== 3 }), qs = out.filter(q => q.kind); assert.ok(out[0].goal, `${l.where}: starts with a goal`); sane(words(out[0].goal), l.where);
    assert.deepEqual(new Set(out.filter(q => q.teach).map(q => q.teach.id)), new Set(l.items.map(i => i.id)), `${l.where}: everything new is introduced`);
    for (const i of l.items) { const first = out.findIndex(q => q.teach?.id === i.id), asked = out.findIndex(q => q.item?.id === i.id || q.pairs?.some(p => p.item?.id === i.id)); assert.ok(asked > first, `${l.where}: ${i.id} is asked after it's been met`); if (i.kind === 'vocab' || i.kind === 'phrase') assert.ok(out.some(q => q.item?.id === i.id && q.skill === 'produce'), `${l.where}: ${i.id} is never produced`); }
    assert.ok(qs.some(typed), `${l.where}: nothing to type`); for (const q of qs) { wrong += check(q, l.where); kinds.set(q.kind, (kinds.get(q.kind) || 0) + 1); }
    for (let i = 1; i < out.length; i++) { const a = out[i - 1].kind, b = out[i].kind; if (!a || !b) continue; pairs++; assert.ok(a !== b, `${l.where}: ${b} twice in a row (${out.map(q => q.kind || '-')})`); if (family(a) === family(b)) next++; }
    assert.ok(out.length <= l.items.length * 2.6 + 8, `${l.where}: too long, ${out.length} steps`); let cards = 0; for (const q of out) { cards = q.teach ? cards + 1 : 0; assert.ok(cards <= 3, `${l.where}: ${cards} cards without a question`); }
  }
  assert.ok(next / pairs < .06, `similar exercises side by side: ${(next / pairs * 100).toFixed(1)}%`); return { wrong, kinds };
}
