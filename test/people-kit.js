// Draws somebody in ink and in color, and checks that nothing in the drawing is broken. Used by the anime-people tests.
import assert from 'node:assert/strict'; import { figure, placed, headOf } from '../client/manga-art.js'; import { cel } from '../client/anime-art.js';
export const at = (n, mood, q, cam = 'wide') => placed({ cam, who: [[n, 170, mood, q]] })[0];
export const good = (n, mood, q, cam) => { const f = at(n, mood, q, cam), say = `${n} ${mood} ${JSON.stringify(q)} ${cam}`; for (const s of [figure(f), cel(f)]) { assert.doesNotMatch(s, /NaN|undefined|null|Infinity|\[object/, say); assert.equal(s.split('<g').length, s.split('</g>').length, say); } const h = headOf(f); for (const v of Object.values(h)) assert.ok(Number.isFinite(v), say); return f; };
