// Colour trains: readings, shades that are too alike, and playing without seeing colour.
import test from 'node:test'; import assert from 'node:assert/strict';
import { content, sane } from './lesson-kit.js';
import { difference, looks, CLEAR, KINDS } from '../client/colour-eye.js';
import { LEVELS, LINES, PAINT, SAYINGS, USUAL, WORDS, GROUPS, asks, beside, game, groupsAt, hex, join, spoken, tellApart, train } from '../client/colour-data.js';
import { parseTokens, hasKanji, plain } from '../client/text.js';
const { TEXT } = await import('../client/colour-game.js'), all = [...LEVELS, 'MIX'];
const read = (src, where) => { for (const t of parseTokens(src)) for (const s of t.segs) { assert.ok(s.r || !hasKanji(s.t), `${where}: no reading for ${s.t} in ${src}`); if (s.r) assert.match(s.r, /^[ぁ-ゖー]+$/, src); } sane(plain(src), where); };
const fair = (r, where) => { assert.ok(r.trains.includes(r.goal) && r.trains.length >= 2 && new Set(r.trains).size === r.trains.length, where); for (const a of r.trains) for (const b of r.trains) if (a < b) assert.ok(tellApart(a, b), `${where}: ${a} and ${b} look too much alike ${JSON.stringify(looks(hex(a.split('+')[0]), hex(b.split('+')[0])))}`); };
const every = f => { for (const l of LEVELS) for (const g of groupsAt(l)) for (const make of asks(g.id, l, USUAL[l])) f(make(), `${l} ${g.id}`); };

test('the measure of difference agrees with the published examples', () => {
  for (const [a, b, want] of [[[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425], [[22.7233, 20.0904, -46.694], [23.0331, 14.973, -42.5619], 2.0373], [[50, 2.5, 0], [73, 25, -18], 27.1492], [[2.0776, .0795, -1.135], [.9033, -.0636, -.5514], .9082]]) assert.ok(Math.abs(difference(a, b) - want) < 1e-4, `${want}`);
  assert.ok(looks('#C93A32', '#80512F').protan < CLEAR.protan, 'red and brown are hard to tell apart with red-green colour blindness, and that has to be noticed');
});
test('every kanji has a reading, in both languages\' texts', () => {
  for (const s of spoken()) read(s, 'spoken'); for (const [k, p] of Object.entries(PAINT)) read(p[2], k); for (const [k, [, ja]] of Object.entries(TEXT)) read(ja, k); for (const g of GROUPS) { read(g.ja, g.id); read(g.eg, g.id); }
  for (const w of WORDS) { read(join(w).ja, w.id); if (w.from) read(w.from.ja, w.id); } for (const l of LINES) read(l[8], l[2]); for (const s of SAYINGS) { read(s[1], s[1]); read(s[2], s[1]); }
  every((r, where) => { read(r.full || r.line, where); sane(r.en, where); if (r.gap) assert.ok(!r.full.includes('＿'), r.full); });
});
test('words sent to review are in the course, with the same reading', () => {
  const ids = new Set(content.items.map(i => i.id)); for (const w of WORDS) if (w.item) assert.ok(ids.has('v:' + w.item.join(':')), w.item[0]); for (const s of SAYINGS) if (s[8]) assert.ok(ids.has('v:' + s[8].join(':')), s[8][0]);
  for (const l of LINES) for (const k of l[6]) assert.ok(WORDS.some(w => w.id === k), `${k} in ${l[2]}`);
});
test('no two trains in one round look alike, with ordinary sight or any common colour blindness', () => {
  assert.equal(KINDS.length, 4); every(fair); every(fair);
  for (const w of WORDS) for (const l of LEVELS.slice(LEVELS.indexOf(w.level))) assert.ok(beside(w, USUAL[l]).length >= 3, `${w.id} at ${l}: too few trains can stand beside it`);
  for (const l of [...LINES.flatMap(l => [l[4], ...l[5]])]) { const [a, b] = l.split('+'); if (b) assert.ok(tellApart(a, b), `${l}: the line can't be seen on the train`); }
});
test('every level and every choice of groups gives a whole game', () => {
  for (const level of all) for (const groups of [USUAL[level], ...groupsAt(level).map(g => [g.id])]) for (let i = 0; i < 8; i++) { const g = game({ level, groups }); assert.equal(g.length, 12); g.forEach((r, n) => fair(r, `${level} ${groups} ${n}`)); if (level !== 'MIX') for (const r of g) assert.ok(groups.includes(r.group), `${level}: ${r.group} wasn't asked for`); }
  const mix = game({ level: 'MIX', groups: USUAL.MIX }); assert.equal(mix[0].level === 'N5' || mix[0].level === 'KANA', true); assert.equal(mix.at(-1).kind === 'word' || LEVELS.indexOf(mix.at(-1).level) >= 4, true);
});
test('the game can be played by name alone', () => {
  every((r, where) => {
    for (const lang of ['en', 'ja']) { const names = r.trains.map(k => plain(train(k)[lang])); assert.equal(new Set(names).size, names.length, `${where}: two trains share a name: ${names}`); names.forEach(n => sane(n, where)); }
    if (r.kind === 'word' && !WORDS.find(w => w.id === r.id).only) assert.ok(plain(r.line).includes(plain(PAINT[r.goal][2])), `${where}: what's heard is what the sign says`);
  });
});
test('everything it says is on the recording list', async () => {
  const { voiceLines } = await import('../scripts/voice-lines.js'), { loadContent } = await import('../server/content.js'), { voiceKey } = await import('../server/recordings.js'), list = await voiceLines(loadContent('/nonexistent'));
  for (const s of spoken()) assert.ok(list.has(voiceKey(plain(s), 'n')), plain(s)); every(r => { for (const s of [r.line, r.full]) if (s) assert.ok(list.has(voiceKey(plain(s), 'n')), plain(s)); });
});
