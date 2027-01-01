// What a stamp may be, who has earned what, and how stamps travel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crc32, deflateSync } from 'node:zlib';
import { loadContent } from '../server/content.js';
import { catalogue } from '../client/stamp-list.js';
import { earned, stopKey } from '../client/stamp-rules.js';
import { checkDesign, checkEarn, checkStamp, contrast, FINISHES, goodInk, INKS, MOST, PAPER, OWN_WAYS, SHAPES, BORDERS } from '../client/stamp-format.js';
import { drawStamp } from '../client/stamp-draw.js';
import { PARTS } from '../client/stamp-parts.js';
import { combineStamps, copyOf, plainPng, readStamps } from '../client/stamp-sync.js';
import { readPng, redraw, shrink, writePng, SIDE } from '../server/picture.js';
const DAY = 864e5, content = loadContent('/nonexistent'), list = catalogue(content), known = new Map(list.map(s => [s.id, s]));
const facts = (f = {}) => Object.fromEntries(Object.entries({ scenes: [], journeys: [], days: [], writing: [], exams: [], met: new Map(), ...f }).map(([k, v]) => [k, () => v]));
const ids = (f, have = new Map(), l = list) => earned(l, facts(f), have, content).map(r => r.id), good = { id: 'own:abcdefgh:abcdef', en: 'Cat club', earn: { when: 'hand' }, design: { shape: 'round', border: 'double', ink: '#B3352B', parts: [{ part: 'mike', x: 50, y: 50, size: 120 }] } };
const own = more => ({ ...good, ...more }), art = more => own({ design: { ...good.design, ...more } });

test('every stamp of ours is sound, and no two are alike', () => {
  assert.ok(list.length > 900); assert.equal(known.size, list.length, 'ids are unique'); const seen = new Map();
  for (const s of list) {
    assert.deepEqual(checkStamp(s, { ours: true }).id, s.id); assert.ok(s.how || s.secret, `${s.id} says how to earn it`);
    const pic = drawStamp(s.design, { key: '' }); assert.doesNotMatch(pic, /NaN|undefined|\[object/, s.id); const twin = seen.get(JSON.stringify(s.design)); assert.ok(!twin, `${s.id} looks just like ${twin}`); seen.set(JSON.stringify(s.design), s.id);
  }
});
test('everything there is to do has a stamp', () => {
  const has = id => assert.ok(list.some(s => s.earn.id === id), `${id} has no stamp`);
  for (const s of content.stations) has(stopKey(s)); for (const l of new Set(content.stations.filter(s => !s.own).map(s => s.line))) has(l); for (const t of content.spoken.talks) has(t.id);
});
test('special ink is for real work, and stays rare', () => {
  const by = k => list.filter(s => s.design.finish === k); assert.ok(by('shimmer').length && by('gold').length && by('silver').length); assert.ok(by('shimmer').length < by('gold').length); assert.ok(list.filter(s => s.design.finish).length < list.length / 10);
  for (const s of list.filter(s => s.design.finish && s.earn.when === 'date')) assert.match(s.earn.on, /^\d\d-\d\d$/, `${s.id} comes round again every year`);
  for (const k of Object.keys(FINISHES)) for (const got of [true, false]) assert.doesNotMatch(drawStamp({ ...good.design, finish: k }, { got }), /NaN|undefined/);
  assert.equal(checkDesign({ ...good.design, finish: 'diamond' }).finish, undefined);
});
test('a secret stamp gives nothing away', () => { const s = list.find(s => s.secret && s.design.parts?.length); const shut = drawStamp(s.design, { got: false, secret: true }); assert.ok(shut.length < drawStamp(s.design).length / 2); for (const w of ['top', 'bottom', 'big']) if (s.design[w]) assert.ok(!shut.includes(s.design[w])); });
test('stamps are earned by what was done', () => {
  const s = content.stations.find(s => s.line === 'N5'), met = new Map(s.items.map((id, i) => [id, 1000 + i])), id = 'stop:' + stopKey(s);
  assert.ok(ids({ met }).includes(id)); assert.equal(earned(list, facts({ met }), new Map(), content).find(r => r.id === id).ts, 1000 + s.items.length - 1, 'dated by the last word');
  assert.ok(!ids({ met: new Map([...met].slice(1)) }).includes(id)); assert.deepEqual(ids({}), []);
  const line = content.stations.filter(s => s.line === 'KANA'), all = new Map(line.flatMap(s => s.items.map(i => [i, 5]))); assert.ok(ids({ met: all }).includes('line:KANA')); for (const i of line.at(-1).items) all.delete(i); assert.ok(!ids({ met: all }).includes('line:KANA'));
  const days = n => Array.from({ length: n }, (_, i) => new Date(i * 9 * DAY).toISOString().slice(0, 10)); assert.ok(ids({ days: days(30) }).includes('days:30'), 'days needn\'t be in a row'); assert.ok(!ids({ days: days(29) }).includes('days:30'));
  assert.ok(ids({ scenes: [{ id: 'a-supa', ending: 'bargain', last: 7 }] }).some(i => i.startsWith('s:') || i.includes('a-supa')));
});
test('a whole season needs every episode, and is dated by the last', () => {
  const s = { id: 's:season', earn: checkEarn({ when: 'all', of: ['a', 'b'] }) }, go = scenes => earned([s], facts({ scenes }), new Map(), content); assert.deepEqual(go([{ id: 'a', ending: 'done', last: 9 }]), []); assert.deepEqual(go([{ id: 'a', ending: 'done', last: 9 }, { id: 'b', ending: 'done', last: 4 }]), [{ id: 's:season', ts: 9 }]);
  for (const of of [[], 'a', [5]]) assert.throws(() => checkEarn({ when: 'all', of })); assert.ok(!OWN_WAYS.includes('all'));
});
test('a stamp once earned is never looked at again', () => { const have = new Map([['days:1', 1]]); assert.ok(!ids({ days: ['2026-01-01'] }, have).includes('days:1')); });
test('a stop keeps its stamp when its number changes', () => { const s = content.stations.find(s => s.line === 'N5'); assert.equal(stopKey({ ...s, id: 'N5-99' }), stopKey(s)); });
test('an owner\'s stamp has limits', () => {
  assert.equal(checkStamp(good).section, 'own'); const bad = (s, why) => assert.throws(() => checkStamp(s), why);
  bad(own({ en: '' }), /name is missing/); bad(own({ en: 'x'.repeat(MOST.en + 1) }), /up to 60/); bad(own({ en: 'a\u202eb' }), /can’t be used/); bad(own({ id: 'days:1' }), /number/); bad(own({ from: 'https://example.com' }), /only go to a page/); bad(own({ from: '#/a"onload=' }), /only go/); bad(own({ earn: { when: 'words', n: 5 } }), /earns/); bad(own({ earn: { when: 'date', on: '02-30' } }), /earns/); bad(own({ story: 'x'.repeat(7000) }), /too much/); bad(null); bad([]);
  bad(art({ shape: 'toString' }), /shapes/); bad(art({ border: '__proto__' }), /borders/); bad(art({ ink: '#FFFF99' }), /too pale/); bad(art({ ink: 'red;x' }), /too pale/); bad(art({ parts: Array(MOST.parts + 1).fill({ part: 'mike' }) }), /up to 12/); bad(art({ parts: [{ part: 'constructor' }] }), /isn’t known/); bad(art({ parts: [{ part: 'mike', x: 900 }] }), /outside/); bad(art({ parts: [{ part: 'mike', x: '5"' }] }), /outside/); bad(art({ parts: [] }), /Add a picture/); bad(art({ picture: { id: '../../x' } }), /picture is missing/); bad(art({ top: 'x'.repeat(15) }), /up to 14/);
  for (const when of ['days', 'date', 'stop', 'story', 'scene', 'hand']) assert.ok(OWN_WAYS.includes(when)); assert.equal(checkEarn({ when: 'days', n: 3, more: 1 }).more, undefined);
  const s = checkStamp(own({ evil: '<b>', design: { ...good.design, drawn: 'x', onload: 'x' } })); assert.equal(s.evil, undefined); assert.equal(s.design.onload, undefined); assert.equal(s.design.drawn, undefined);
});
test('words on a stamp can\'t become markup', () => { const out = drawStamp(checkDesign({ ...good.design, top: '<b>&"', big: '<i>', parts: [{ part: 'sign', text: '<a>' }] }), { ours: false }); assert.doesNotMatch(out, /<b>|<i>|<a>|&"/); });
test('every ink can be read on paper', () => { for (const k of Object.keys(INKS)) assert.ok(goodInk(k) && contrast(k, PAPER) >= 4, k); });
test('every shape, border and picture draws', () => { for (const shape of Object.keys(SHAPES)) for (const border of Object.keys(BORDERS)) assert.doesNotMatch(drawStamp({ ...good.design, shape, border, parts: [] , big: 'あ' }), /NaN|undefined/); for (const part of Object.keys(PARTS)) assert.doesNotMatch(drawStamp({ ...good.design, parts: [{ part, x: 50, y: 50, size: 100 }] }), /NaN|undefined/, part); });

const dots = (w, h, f = () => [200, 30, 30]) => { const rgb = Buffer.alloc(w * h * 3); for (let i = 0; i < w * h; i++) rgb.set(f(i % w, Math.floor(i / w)), i * 3); return { w, h, rgb }; }, png = (...a) => writePng(dots(...a));
const chunk = (type, body) => { const b = Buffer.alloc(body.length + 12); b.writeUInt32BE(body.length, 0); b.write(type, 4, 'latin1'); body.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + body.length)) >>> 0, 8 + body.length); return b; }, SIGN = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), head = (w, h, depth = 8, color = 2) => { const b = Buffer.alloc(13); b.writeUInt32BE(w, 0); b.writeUInt32BE(h, 4); b[8] = depth; b[9] = color; return chunk('IHDR', b); }, end = chunk('IEND', Buffer.alloc(0)), make = (...c) => Buffer.concat([SIGN, ...c, end]);
test('an uploaded picture is drawn again', () => {
  const back = readPng(png(40, 30)); assert.deepEqual([back.w, back.h], [40, 30]); assert.deepEqual([...back.rgb.subarray(0, 3)], [200, 30, 30]); const small = shrink(dots(900, 300)); assert.deepEqual([small.w, small.h], [SIDE, Math.round(SIDE / 3)]);
  const note = Buffer.from('Comment\0taken at 51.5, -0.1<script>'), with_ = Buffer.concat([png(20, 20).subarray(0, 33), chunk('tEXt', note), png(20, 20).subarray(33), Buffer.from('<script>')]), out = redraw(with_.toString('base64')); assert.ok(!out.png.includes('script') && !out.png.includes('taken'), 'notes and leftovers are gone'); assert.equal(out.id, redraw(png(20, 20).toString('base64')).id, 'the same dots are the same picture'); assert.equal(plainPng(out.png.toString('base64')).id, null);
});
test('see-through and grey pictures work too', () => { const see = make(head(1, 1, 8, 6), chunk('IDAT', deflateSync(Buffer.from([0, 9, 9, 9, 0])))); assert.deepEqual([...readPng(see).rgb], [255, 255, 255]); assert.deepEqual([...readPng(make(head(1, 1, 8, 0), chunk('IDAT', deflateSync(Buffer.from([0, 77]))))).rgb], [77, 77, 77]); });
test('anything that isn\'t a sound, small PNG is turned away', () => {
  const no = (b, why) => assert.throws(() => redraw(Buffer.isBuffer(b) ? b.toString('base64') : b), e => e.status === 400 && (!why || why.test(e.message)));
  no(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)">${' '.repeat(80)}</svg>`), /isn’t a picture/); no(Buffer.from('<!doctype html>' + ' '.repeat(99))); no(Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Array(99).fill(0)])); no(Buffer.from('GIF89a' + ' '.repeat(99))); no('not base64 !'); no(undefined); no({}); no('');
  const sound = png(30, 30), hurt = Buffer.from(sound); hurt[60] ^= 255; no(hurt, /damaged/); no(sound.subarray(0, sound.length - 20), /damaged/); no(make(head(3000, 3000), chunk('IDAT', deflateSync(Buffer.alloc(10)))), /too big/); no(make(head(0, 9), chunk('IDAT', deflateSync(Buffer.alloc(10)))), /damaged/); no(make(head(10, 10, 16), chunk('IDAT', deflateSync(Buffer.alloc(10)))), /can’t be used/);
  no(make(head(10, 10), chunk('IDAT', deflateSync(Buffer.alloc(50000000)))), /damaged/); // a small file that swells up
  no(make(head(10, 10), chunk('IDAT', deflateSync(Buffer.alloc(9)))), /damaged/); no(make(chunk('IDAT', deflateSync(Buffer.alloc(9))), head(10, 10)), /damaged/); no(Buffer.concat([png(9, 9), Buffer.alloc(1500000)]), /too big|one piece/); assert.throws(() => plainPng(Buffer.from('<svg>').toString('base64'))); assert.throws(() => plainPng(png(300, 300).toString('base64')));
});
test('two stamp books go together without losing anything', () => { const both = combineStamps([{ id: 'days:1', ts: 50 }, { id: 'days:3', ts: 5 }], [{ id: 'days:1', ts: 20 }, { id: 'days:5', ts: 9 }]); assert.deepEqual(Object.fromEntries(both.map(r => [r.id, r.ts])), { 'days:1': 20, 'days:3': 5, 'days:5': 9 }); });
test('stamps from a file are checked', () => {
  const fail = () => new Error('damaged'), read = (stamps, more) => readStamps({ stamps, ...more }, { known, server: 'zzzzzzzz', redraw, fail }); assert.deepEqual(readStamps({}, { known, redraw, fail }).stamps, [], 'an older file has none');
  for (const bad of [{}, 'x', [{ id: 5, ts: 1 }], [{ id: 'days:1', ts: 'x' }], [{ id: '<b>', ts: 1 }]]) assert.throws(() => read(bad), /damaged/); assert.throws(() => read([], { stampPictures: [] }), /damaged/);
  const p = redraw(png(20, 20).toString('base64')), s = checkStamp(art({ picture: { id: p.id } })), got = read([{ id: s.id, ts: 5, stamp: s }, { id: 'own:zzzzzzzz:abcdef', ts: 1, stamp: own({ id: 'own:zzzzzzzz:abcdef' }) }, { id: 'own:qqqqqqqq:abcdef', ts: 1, stamp: { en: '<b>' } }], { stampPictures: { [p.id]: p.png.toString('base64') } });
  assert.deepEqual(got.stamps.map(r => r.id), [s.id], 'this server\'s own stamps and broken ones stay out'); assert.ok(got.pictures.has(p.id)); assert.equal(copyOf(list[0]).id, list[0].id);
});

test('a graded test counts for everything up to its best stamp, and practice never does', () => {
  const l = list.filter(s => s.earn.when === 'graded'), got = (...rows) => earned(l, facts({ exams: rows.map(([level, stamp, ts]) => ({ level, ts, result: { estimate: { pass: true }, ...(stamp !== undefined && { graded: { stamp } }) } })) }), new Map(), content).map(r => `${r.id} ${r.ts}`).sort();
  assert.equal(l.length, 16); assert.deepEqual(got(['N5', 'top', 5]), ['graded:N5:finish 5', 'graded:N5:pass 5', 'graded:N5:top 5']);
  assert.deepEqual(got(['N4', 'finish', 1], ['N4', 'pass', 3]), ['graded:N4:finish 1', 'graded:N4:pass 3']);
  assert.deepEqual(got(['ALL', 'finish', 2]), ['graded:ALL:finish 2']); assert.deepEqual(got(['N3', null, 1], ['N3', undefined, 2]), []);
});

test('places: a list of things to meet, which don\'t count as words', () => {
  const s = [{ id: 'place:aomori', earn: { when: 'met', of: ['pl:aomori', 'pl:akita'] } }, { id: 'words:2', earn: { when: 'words', n: 2 } }], got = m => earned(s, facts({ met: new Map(m) }), new Map(), content).map(r => `${r.id} ${r.ts}`);
  assert.deepEqual(got([['pl:aomori', 5]]), []); assert.deepEqual(got([['pl:aomori', 5], ['pl:akita', 9]]), ['place:aomori 9']); assert.deepEqual(got([['pl:akita', 1], ['a', 3], ['b', 4]]), ['words:2 4']);
  assert.deepEqual(checkEarn({ when: 'met', of: ['pl:aomori'] }), { when: 'met', of: ['pl:aomori'] }); for (const of of [[], undefined, Array(201).fill('a')]) assert.throws(() => checkEarn({ when: 'met', of })); assert.throws(() => checkEarn({ when: 'met', of: ['a'] }, OWN_WAYS));
});

test('no picture on our own stamps touches the border or another picture', async () => {
  const { outlineOf, measured, PARTS } = await import('../client/stamp-parts.js'), { PLACE_PARTS = {} } = await import('../client/stamp-places.js').catch(() => ({})), { pathOf, sizeIn } = await import('../client/stamp-draw.js');
  for (const k of Object.keys(PARTS)) if (!PLACE_PARTS[k]) assert.ok(measured(k), `${k} has no row in REACH`);
  const corners = (p, k) => { const c = Math.cos((p.turn || 0) * Math.PI / 180), s = Math.sin((p.turn || 0) * Math.PI / 180), z = p.size / 100; return outlineOf(p).map(([x, y]) => [50 + (p.x - 50 + (x * c - y * s) * z) * k, 50 + (p.y - 50 + (x * s + y * c) * z) * k]); };
  const split = (a, b, nx, ny) => { const on = q => q.map(p => p[0] * nx + p[1] * ny); return Math.max(...on(a)) <= Math.min(...on(b)) + .01 || Math.max(...on(b)) <= Math.min(...on(a)) + .01; };
  const apart = (a, b) => split(a, b, 1, 0) || split(a, b, 0, 1) || [a, b].some(s => s.some(([x, y], i) => { const [u, v] = s[(i + 1) % s.length]; return (v !== y || x !== u) && split(a, b, v - y, x - u); }));
  const edges = {}, edge = shape => (edges[shape] ||= pathOf(shape, 1).slice(1, -1).split('L').map(p => { const [x, y] = p.split(' ').map(Number); return Math.hypot(x - 50, y - 50); }));
  for (const s of list) {
    if (s.design.drawn || !s.design.parts?.length) continue; const all = s.design.parts.map(p => corners(p, sizeIn(s.design))), e = edge(s.design.shape);
    for (const c of all) for (const [x, y] of c) { const i = Math.round(((Math.atan2(x - 50, 50 - y) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * e.length) % e.length; assert.ok(Math.hypot(x - 50, y - 50) < e[i] * .96, `${s.id}: a picture crosses the border`); }
    for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) assert.ok(apart(all[i], all[k]), `${s.id}: ${s.design.parts[i].part} and ${s.design.parts[k].part} overlap`);
  }
});

test('a short word inside a longer one does not choose the picture', async () => {
  const { picturesFor } = await import('../client/stamp-topics.js'), has = (text, part) => JSON.stringify(picturesFor('nobody', text)).includes(part);
  assert.ok(!has('a quiet village', 'pill')); assert.ok(!has('still raining', 'pill')); assert.ok(has('feeling ill today', 'pill'));
});
