// The same visitor as scripts/daily-player.js, checking everything it's handed on the way.
import assert from 'node:assert/strict';
import { dailyPlayer } from '../scripts/daily-player.js';
import { FRAMES, frame } from '../client/art.js';
import { PIC_KEYS } from '../client/daily-art.js';
import { GOODS } from '../client/quests.js';
const drawn = new Set(); // each scene only needs drawing once
export const dailyChecks = ({ read, id, theme }) => {
  const p = dailyPlayer({ theme }), pic = k => assert.ok(PIC_KEYS.includes(k) || GOODS[k], `${id}: no picture of ${k}`), line = l => { if (l) { assert.ok(l[0] && l[2], `${id}: ${l[1]}`); read(l[1], id); } }, both = (ja, en) => { read(ja, id); assert.ok(en, `${id}: ${ja} has no English`); }, once = (list, what) => assert.equal(new Set(list).size, list.length, `${id}: the same thing twice: ${what || list}`);
  return {
    balance(n) { assert.ok(n >= 0); }, async out(n) { assert.ok(n > 0); },
    async menu(o) { o.list.forEach(x => { both(x.ja, x.en); pic(x.k); assert.match(x.level, /^N[1-5]$/); }); once(o.list.map(x => x.v)); return p.menu(o); },
    async spot(n, o = {}) { assert.ok(FRAMES[n], `${id}: no place called ${n}`); if (o.ja) read(o.ja, id); const look = JSON.stringify([n, o.npc, o.clerk, o.town, o.night, o.dark, o.shop, o.bags, o.chair]); if (!drawn.has(look)) { drawn.add(look); assert.ok(!/undefined|NaN|\[object/.test(frame(n, { weather: 'sun', place: {}, ...o })), `${id}: ${look}`); } },
    async readoff(o) { assert.ok(o.prompt); line(o.line); both(...o.title); if (o.k) pic(o.k); o.rows.forEach(r => both(r.ja, r.en)); once(o.rows.map(r => r.v)); once(o.rows.map(r => r.ja)); assert.equal(o.rows.filter(r => r.v === o.answer).length, 1, `${id}: ${o.prompt}`); return p.readoff(o); },
    async picture(o) { assert.ok(o.prompt && o.good && o.wrong); line(o.line); o.list.forEach(x => { pic(x.k); assert.ok(x.en); }); once(o.list.map(x => x.v)); assert.equal(o.list.filter(x => x.v === o.answer).length, 1); return p.picture(o); },
    async putin(o) { assert.ok(o.prompt && o.items.length > 1 && o.boxes.length > 1); line(o.line); o.boxes.forEach(b => both(b.ja, b.en)); once(o.boxes.map(b => b.v)); for (const i of o.items) { both(i.ja, i.en); pic(i.k); assert.ok(i.why, `${id}: nothing to say about ${i.en}`); for (const to of [i.to].flat()) assert.ok(o.boxes.some(b => b.v === to), `${id}: nowhere to put ${i.en} (${to})`); } return p.putin(o); },
    async bench(o) { assert.ok(o.prompt && o.look(new Set())); both(...o.name); o.jobs.forEach(j => { both(j.ja, j.en); assert.ok(j.note, `${id}: ${j.en}`); for (const a of [j.after || []].flat()) assert.ok(o.jobs.some(x => x.v === a && x.need), `${id}: ${a}`); }); assert.ok(o.jobs.some(j => j.need)); const did = new Set(); o.jobs.filter(j => j.need).forEach(j => { did.add(j.v); o.look(did); }); return p.bench(o); },
    async gauge(o) { assert.ok(o.prompt && o.name && o.unit.length === 2); line(o.line); assert.ok(o.answer >= o.min && o.answer <= o.max && (o.answer - o.min) % (o.step || 1) === 0, `${id}: ${o.prompt} can't be set`); assert.notEqual(o.start ?? o.min, o.answer, `${id}: already right`); if (o.look) { o.look(o.min); o.look(o.max); } return p.gauge(o); },
    async gather(o) { assert.ok(o.prompt); line(o.line); o.shelf.forEach(x => { both(x.ja, x.en); pic(x.k); }); once(o.shelf.map(x => x.k)); assert.ok(Object.values(o.want).some(Boolean)); for (const [k, n] of Object.entries(o.want)) assert.ok(n >= 0 && n <= (o.max || 6) && o.shelf.some(x => x.k === k), `${id}: ${k}`); return p.gather(o); },
    async dayof(o) { assert.ok(o.prompt); line(o.line); both(...o.title); assert.ok(o.answer >= 1 && o.answer <= o.days && o.first >= 0 && o.first < 7); for (const m of Object.values(o.marks || {})) { read(m[0].replace(/[一-龠]/g, ''), id); assert.ok(m[1]); } return p.dayof(o); },
  };
};
