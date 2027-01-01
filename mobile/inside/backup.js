// Reads a file from "Export my data", from this app or from a Kakueki server. Every record is checked before anything is changed.
import { LEVELS } from './server/content.js';
import { ALL } from './server/overall.js';
import { GOAL } from '../shop.js';
export const FORMAT = 1;
const str = (v, max = 200) => typeof v === 'string' && v.length > 0 && v.length <= max, num = Number.isFinite, int = (v, lo = 0, hi = 1e9) => Number.isInteger(v) && v >= lo && v <= hi, thing = v => !!v && typeof v === 'object' && !Array.isArray(v), time = v => num(v) && v >= 0 && v < 8.64e15, skill = v => v === 'recognise' || v === 'produce', orNull = (v, ok) => v === null || ok(v);
const part = p => thing(p) && str(p.name) && num(p.score) && num(p.max) && num(p.min), estimate = e => thing(e) && num(e.score) && num(e.need) && typeof e.pass === 'boolean' && Array.isArray(e.parts) && e.parts.every(part);
const LETTERS = ['A', 'B', 'C', 'D', 'E', null], graded = g => thing(g) && str(g.id, 64) && ['full', 'short'].includes(g.length) && ['on', 'off', 'over'].includes(g.timer) && [1, 1.5, 2].includes(g.extra) && typeof g.out === 'boolean' && [null, 'finish', 'pass', 'top'].includes(g.stamp) && int(g.bonus, 0, 20) && LETTERS.includes(g.grade) && num(g.started) && ['read', 'heard', 'answered'].every(k => int(g[k])) && ['low', 'high'].every(k => orNull(g[k], int)) && Array.isArray(g.left) && g.left.every(x => str(x));
const order = o => Array.isArray(o) && o.length > 1 && o.length < 9 && o.every(n => int(n, 0, o.length - 1)) && new Set(o).size === o.length, test = r => r.graded === undefined || (graded(r.graded) && int(r.points, 0, 40) && r.points >= r.graded.bonus && r.detail.every(d => order(d.order) && int(d.answer, 0, d.order.length - 1) && orNull(d.given, n => int(n, 0, d.order.length - 1))));
const level = l => l === null || LEVELS.includes(l), overall = o => thing(o) && level(o.level) && typeof o.known === 'boolean' && ['sure', 'rounds', 'kind', 'time', 'left'].includes(o.end) && int(o.rounds, 1, 99) && ['pass', 'score'].every(k => Array.isArray(o[k]) && [0, 5].includes(o[k].length) && o[k].every(n => int(n, 0, 180))) && Array.isArray(o.skills) && [0, 3].includes(o.skills.length) && o.skills.every(level);
const OK = {
  cards: c => str(c.item) && skill(c.skill) && num(c.s) && c.s > 0 && num(c.d) && c.d >= 1 && c.d <= 10 && time(c.last) && time(c.due) && int(c.reps) && int(c.lapses) && int(c.rating, 1, 4),
  reviews: r => str(r.id, 64) && str(r.item) && skill(r.skill) && int(r.rating, 1, 4) && time(r.ts) && orNull(r.gap, g => num(g) && g >= 0) && orNull(r.source, s => typeof s === 'string' && s.length <= 20),
  journeys: j => str(j.id) && int(j.best, 0, 99) && int(j.total, 0, 99) && int(j.times, 1) && time(j.last),
  scenes: s => str(s.id) && str(s.ending) && int(s.times, 1),
  writing: w => str(w.item) && int(w.stage, 0, 3) && int(w.clean, 0, 99) && int(w.tries, 0, 1e6) && time(w.ts),
  wallet: w => str(w.key) && /^(tap|goal|streak|gift|buy|scene):./.test(w.key) && int(w.amount, -1e6, 1e6) && time(w.ts),
  exams: e => [...LEVELS, ALL].includes(e.level) && time(e.ts) && int(e.seconds, -2147483648, 2147483647) && thing(e.result) && int(e.result.right) && int(e.result.count) && orNull(e.result.estimate, estimate) && Array.isArray(e.result.detail) && e.result.detail.every(d => thing(d) && str(d.id) && typeof d.ok === 'boolean') && test(e.result) && (e.result.points === undefined || int(e.result.points, 0, 40)) && (e.level === ALL) === (e.result.overall !== undefined) && (e.level !== ALL || overall(e.result.overall)),
};
const FIELDS = { cards: 'item skill s d last due reps lapses rating', reviews: 'id item skill rating ts gap source', journeys: 'id best total times last', scenes: 'id ending times last', writing: 'item stage clean tries ts', wallet: 'key amount ts', exams: 'id level ts seconds result' };
const ID = { cards: r => r.item + '\n' + r.skill, reviews: r => r.id, journeys: r => r.id, scenes: r => r.id + '\n' + r.ending, writing: r => r.item, wallet: r => r.key, exams: r => r.id };
const dayOf = ts => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function readBackup(text, fail) {
  const broken = () => fail('This file is damaged, so nothing has changed. Try another copy of it.'), other = () => fail('This isn\'t a file from Export my data, so nothing has changed.');
  let f; try { f = JSON.parse(text); } catch { throw /^\s*\{\s*"(app|exported)"/.test(text) ? broken() : other(); }
  if (!thing(f) || !['cards', 'reviews', 'settings'].every(k => Object.hasOwn(f, k))) throw other();
  if (f.format !== undefined && f.format !== FORMAT) throw int(f.format) && f.format > FORMAT ? fail('This file is from a newer version of Kakueki. Update the app, then try again.') : broken();
  const own = f.app !== undefined; // a server's file has no wallet: its points are worked out again from what was studied
  if (!thing(f.settings) || !thing(f.scenes) || (own && !Array.isArray(f.wallet)) || !['cards', 'reviews', 'journeys', 'exams', 'writing'].every(k => Array.isArray(f[k]) && f[k].every(thing))) throw broken();
  let exams; try { exams = f.exams.map((e, i) => ({ ...e, id: i + 1, result: JSON.parse(e.result) })); } catch { throw broken(); }
  const scenes = []; for (const [id, ends] of Object.entries(f.scenes)) { if (!thing(ends)) throw broken(); for (const [ending, times] of Object.entries(ends)) scenes.push({ id, ending, times, last: 0 }); }
  const raw = { cards: f.cards, reviews: f.reviews, journeys: f.journeys, scenes, writing: f.writing, exams, wallet: own ? f.wallet : [] }, rows = {};
  for (const [n, list] of Object.entries(raw)) {
    if (!list.every(r => thing(r) && OK[n](r)) || new Set(list.map(ID[n])).size !== list.length) throw broken();
    rows[n] = list.map(r => Object.fromEntries(FIELDS[n].split(' ').map(k => [k, r[k]])));
  }
  const days = new Map(); if (!own) for (const r of rows.reviews) { const d = dayOf(r.ts); days.set(d, (days.get(d) || 0) + 1); }
  return { rows, settings: f.settings, exported: typeof f.exported === 'string' ? f.exported : null, wallet: own, days: [...days.keys()], goals: [...days].filter(([, n]) => n >= GOAL).map(([d]) => d) };
}
