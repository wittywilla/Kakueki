import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS as ALL, GOODS, TRIPS, yen } from '../client/quests.js';
export const QUESTS = ALL.filter(q => q.play); // the rest have a page and tests of their own
import { FRAMES } from '../client/art.js';
import '../client/ride-art.js';
import { ROLE } from '../client/cast.js';
import { parseTokens, plain, hasJapanese, hasKanji } from '../client/text.js';
import { lifePlayer } from './life-kit.js';
import { abroadPlayer } from './abroad-kit.js';
import { dailyPlayer } from '../scripts/daily-player.js';
import { dailyChecks } from './daily-kit.js';
const { GEAR_KINDS } = await import('../client/ride-art.js');
export const pick = a => a[Math.random() * a.length | 0], shuffle = a => [...a].sort(() => Math.random() - .5);
// Every kanji a learner sees must carry a reading.
// The games are played thousands of times and say the same things again and again, so each text is checked once.
export const fine = new Set(), read = (src, at) => { if (fine.has(src)) return; for (const t of parseTokens(src)) { assert.ok(!/[[\]=|]/.test(t.surface), `${at}: stray markup in ${t.surface}`); for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${at}: no reading for ${g.t}`); } fine.add(src); };
// Anything a learner reads may come twice: in English, and in Japanese with readings.
export const both = (x, id) => { if (x?.ja !== undefined || x?.en !== undefined) { assert.ok(x.en && x.ja, `${id}: ${JSON.stringify(x)}`); read(x.ja, id); assert.ok(hasJapanese(x.ja)); } return x; }, LV = ['NEW', 'N5', 'N4', 'N3', 'N2', 'N1'];
export const player = (id, log) => {
  const s = { ...lifePlayer({ read, id, pick }), ...abroadPlayer({ read, id }), ...dailyChecks({ read, id, theme: log.theme }), lv: log.lv || pick(LV), pick, shuffle, chance: p => Math.random() < p, vary: (k, l) => { assert.ok(k && l.length > 1); return pick(l); }, at() {}, async trash() {}, staff(m) { assert.ok(m.id && m.name && m.en); }, theme: log.theme, weather() {}, async act(n) { log.acts.add(n); }, async scan() {},
    async scene(n, o = {}) { both(o.text, id); assert.ok(FRAMES[n], n); log.acts.add(n); }, async tap({ prompt, spots, answer, good, hint }) { [prompt, good, hint, ...spots.map(x => x.note)].forEach(x => x && assert.ok(both(x, id).ja, `${id}: no Japanese for ${x}`)); assert.ok(prompt && good && spots.length > 1); for (const x of spots) { read(x.ja, id); assert.ok(x.en && GEAR_KINDS.includes(x.kind), `${id}: ${x.kind}`); if (x.v !== answer) assert.ok(x.note, `${id}: nothing happens at ${x.v}`); } assert.equal(new Set(spots.map(x => x.v)).size, spots.length); assert.equal(spots.filter(x => x.v === answer).length, 1, `${id}: ${prompt}`); return Math.random() < .6; },
    async stopcall({ who, line, en, sign, goal, goalEn, how }) { assert.ok(en && sign && goalEn && how); assert.ok(who in ROLE); read(line, id); read(goal, id); return Math.random() < .5; },
    async notice({ rows, prompt, options, answer, good }) { assert.ok(both(prompt, id).ja && both(good, id).ja); [...rows, ...options].forEach(x => { read(x[0], id); assert.ok(x[1]); }); assert.equal(options.filter(x => x[2] === answer).length, 1); return Math.random() < .6; },
    async fareboard({ no, board, at }) { read(at[0], id); assert.equal(board.filter(b => b.no === no).length, 1); board.forEach(b => assert.equal(b.yen % 10, 0)); return Math.random() < .6; },
    async say(who, jp, en) { assert.ok(who && en, id); read(jp, id); assert.ok(hasJapanese(jp)); },
    async choose(q, os) { assert.ok(both(q, id) && os.length > 1); os.forEach(o => both(o.note, id)); for (const o of os) { read(o.jp, id); assert.ok(o.en && ['good', 'okay', 'oops'].includes(o.tone), `${id}: ${o.jp}`); if (o.tone !== 'good') assert.ok(o.note || o.v !== undefined); } assert.ok(os.some(o => o.tone === 'good')); return pick(os).v; },
    async blank(q, text, os, answer, after) { assert.equal(text.split('＿＿').length, 2, text); assert.equal(os.filter(o => o === answer).length, 1, `${id}: ${text}`); assert.equal(new Set(os).size, os.length); read(text.replace('＿＿', ''), id); os.forEach(o => read(o, id)); both(q, id); assert.ok((both(after, id).en || after).split('|')[0] && plain(text)); return Math.random() < .5; },
    async shop({ list, shelf, sale }) { for (const k of [...list, ...shelf]) assert.ok(GOODS[k], k); for (const k of list) assert.ok(shelf.includes(k), `${id}: ${k} is not on the shelf`); const all = Math.random(), items = all < .5 ? [...list] : shuffle(shelf).slice(0, 1 + Math.random() * shelf.length); if (all < .2) items.push(...shelf.filter(k => !items.includes(k) && ['ice', 'purin', 'melonpan', 'ringo', 'choco', 'gyunyu'].includes(k))); const total = items.reduce((a, k) => a + (k === sale ? GOODS[k][2] / 2 : GOODS[k][2]), 0); assert.ok(Number.isInteger(total)); return { items, total, sale }; },
    async brief(t, npc) { assert.ok(t && npc); }, going(n) { read(n, id); },
    async screen({ goal, line, keys, answer }) { assert.ok(goal && line[2]); read(line[1], id); keys.forEach(k => { read(k[0], id); assert.ok(k[1]); }); assert.equal(keys.filter(k => k[2] === answer).length, 1, `${id}: ${goal}`); return Math.random() < .6; }, async form({ prompt, facts, rows }) { assert.ok(prompt && facts.length); for (const [ja, en, os, a] of rows) { read(ja, id); os.forEach(o => read(o, id)); assert.ok(en); assert.equal(os.filter(o => o === a).length, 1, `${id}: ${ja}`); assert.equal(new Set(os).size, os.length); } return Math.random() < .6; },
    async street({ line, answer }) { read(line[1], id); assert.match(answer, /^[12][lr]$/); return Math.random() < .6; }, async find({ line, things, answer }) { read(line[1], id); assert.equal(things.filter(t => t[2] === answer[2]).length, 1); assert.equal(new Set(things.map(t => t[2])).size, things.length); return true; }, async number({ line, answer }) { read(line[1], id); assert.ok(answer > 0 && line[2].includes(answer)); return Math.random() < .6; }, async coins(n, t) { both(t, id); assert.ok(n % 5 === 0); return n; },
    async signs({ prompt, signs, answer }) { both(prompt, id); signs.forEach(x => read(x[1], id)); assert.equal(signs.filter(x => x[3] === answer).length, 1); return Math.random() < .6; }, async phone({ title, rows, answer }) { read(title[0], id); rows.forEach(r => { read(r.jp, id); assert.ok(r.en); r.tags?.forEach(t => { read(t[0], id); assert.ok(t[1]); }); }); assert.equal(rows.filter(r => r.v === answer).length, 1); return Math.random() < .6; }, async charge() {}, async ticket({ to, fare, stops }) { const all = [fare, ...stops.map(x => x.fare)]; assert.equal(new Set(all).size, all.length); read(to, id); return pick(all); }, async trains({ to, end, reach }) { assert.ok(to !== end && reach >= 1 && reach <= 3); read(end, id); const k = Math.random() * 3 | 0; return { type: ['local', 'semi', 'express'][k], stops: k < reach }; },
    async pay(n) { assert.ok(n > 0 && n < 10000 && n % 5 === 0); return pick(['ic', 'exact', 'change']); },
    async board(ts) { assert.equal(ts.filter(t => t.right).length, 1); ts.forEach(t => read(t.to, id)); return pick(ts).track; } };
  return s;
};
// Every quest is played 12,000 times, so that even its rarest ending turns up. They're shared between the endings-*.test.js files, which run side by side.
export function endings(part, parts) {
  for (const q of QUESTS.filter((_, i) => i % parts === part)) test(`${q.id}: every ending can happen and all text is well formed`, async () => {
    const got = new Set(), log = { acts: new Set() }; read(q.title, q.id); if (q.levels) { assert.deepEqual(Object.keys(q.levels), LV); Object.values(q.levels).forEach(x => both(x, q.id)); Object.values(q.endings).forEach(e => { assert.ok(e[4], `${q.id}: ${e[0]} needs Japanese text`); read(e[4], q.id); }); }
    for (let i = 0; i < 12000; i++) { const e = await q.play(player(q.id, log)); assert.ok(q.endings[e], `${q.id} ended with ${e}`); got.add(e); }
    assert.deepEqual([...got].sort(), Object.keys(q.endings).sort());
  });
}
