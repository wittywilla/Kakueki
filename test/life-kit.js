import { AT, ROAD_SIGNS, SPACES } from '../client/life-signs.js';
// An imaginary visitor for the hands-on pieces in client/life-tools.js. It checks what it's given and answers at random.
import assert from 'node:assert/strict';
export const lifePlayer = ({ read, id, pick }) => ({
  place(name, npc) { assert.match(name, /-(room|out|in|gate|exit|platform)$/); if (npc) assert.match(npc, /^(shiba|penguin|rabbit|bear|tanuki|redpanda)$/); },
  balance(n) { assert.ok(n >= 0); }, async out(n) { assert.ok(n > 0); },
  async tapCard({ prompt, idle, after, fare, ok = true }) { assert.ok(prompt && (after || fare >= 0)); for (const x of [idle, after]) if (x) { assert.ok(x[1]); read(x[0], id); } return ok; },
  async paper({ prompt, title, lines, options, answer }) { assert.ok(prompt && lines.length); for (const [ja, en] of [title, ...lines, ...options]) { read(ja, id); assert.ok(en, ja); } assert.equal(options.filter(o => o[2] === answer).length, 1); assert.equal(new Set(options.map(o => o[0])).size, options.length); return pick([true, false]); },
  async sort({ prompt, bins, items }) { assert.ok(prompt && bins.length > 1 && items.length > 2); for (const [ja, en] of [...bins, ...items]) { read(ja, id); assert.ok(en, ja); } for (const [ja, , to, why] of items) { assert.ok(bins.some(b => b[2] === to), `${id}: nowhere to put ${ja}`); assert.ok(why, ja); } return pick([0, 0, 1, 3]); },
  async order({ prompt, steps }) { assert.ok(prompt && steps.length > 2); for (const [ja, en] of steps) { read(ja, id); assert.ok(en, ja); } assert.equal(new Set(steps.map(x => x[0])).size, steps.length); return pick([0, 0, 1, 3]); },
  async walk({ prompt, who, turns, lines }) { assert.ok(prompt && who); assert.equal(turns.length, lines.length); let x = 1, y = 3, f = 0; for (const [i, t] of turns.entries()) { const [ja, en] = lines[i]; read(ja, id); assert.ok(en); assert.ok({ l: /左/, r: /右/, s: /まっすぐ/ }[t].test(ja), `${id}: ${ja} isn't ${t}`); f = (f + { l: 3, s: 0, r: 1 }[t]) % 4; x += [0, 1, 0, -1][f]; y += [-1, 0, 1, 0][f]; assert.ok(AT.x[x] && AT.y[y], `${id}: walked off the map`); } return pick([0, 0, 1, 3]); },
  async roadsigns({ prompt, signs, answer }) { assert.ok(prompt); assert.ok(signs.every(([k, name]) => ROAD_SIGNS.includes(k) && name), id); assert.equal(signs.filter(x => x[0] === answer).length, 1); return pick([true, false]); },
  async spaces({ prompt, line, spots, answer }) { assert.ok(prompt); if (line) read(line[1], id); assert.ok(spots.every(([k, name]) => SPACES.includes(k) && name), id); const keys = spots.map(([k, , up]) => k + (up ? '-up' : '')); assert.equal(new Set(keys).size, keys.length); assert.ok(keys.includes(answer)); return pick([true, false]); },
});
