// An imaginary visitor for the hands-on pieces in client/abroad-tools.js, for quests.test.js and abroad.test.js.
import assert from 'node:assert/strict';
import { hasJapanese } from '../client/text.js';
// Just enough of a browser for the page's own files to load. Import this file before them.
globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {}; globalThis.Audio ??= class {}; globalThis.document ??= { addEventListener() {}, documentElement: { dataset: {} } }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.matchMedia ??= () => ({ matches: true, addEventListener() {} }); globalThis.location ??= { hash: '' };
export const abroadPlayer = ({ read, id, see = () => {} }) => ({
  async setup(text, room) { assert.match(text, /[.?!]$/, id); assert.match(room, /^[a-z]+$/, id); },
  async letter({ kind, from, title, lines, asks }) {
    assert.ok(['letter', 'notice', 'warning', 'contract', 'sign', undefined].includes(kind), id);
    for (const l of [from, title, ...lines].filter(Boolean)) { assert.ok(l.length === 2 || l.length === 4, `${id}: ${l}`); for (let i = 0; i < l.length; i += 2) { read(l[i], id); see(l[i]); assert.ok(l[i + 1], `${id}: no English for ${l[i]}`); } }
    for (const [q, opts, why] of asks) { assert.ok(q && why && opts.length > 2, `${id}: ${q}`); assert.equal(new Set(opts.map(o => o[0])).size, opts.length); for (const [t, en] of opts) { if (hasJapanese(t)) { read(t, id); see(t); assert.ok(en, `${id}: ${t}`); } } }
    return Math.random() < .6;
  },
  async steps({ prompt, steps, why }) { assert.ok(prompt && why && steps.length > 2); for (const [ja, en] of steps) { read(ja, id); see(ja); assert.ok(en); } return Math.random() < .6; },
});
