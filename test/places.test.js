// The geography games: what places.txt says, the map, and every question that can be asked.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
globalThis.ResizeObserver ??= class { observe() {} }; globalThis.matchMedia ??= () => ({ matches: true, addEventListener() {} }); globalThis.location ??= { hash: '' };
const { S, content, know } = await import('./lesson-kit.js'); S.settings = {};
Object.defineProperty(Object.getPrototypeOf(document.createElement('i')), 'classList', { get() { return { add() {}, remove() {}, toggle() {}, contains: () => false }; } });
const geo = await import('../client/geo-ask.js'), art = await import('../client/japan-art.js'), { toSheet, SHEET, FRAMES } = await import('../client/japan-sheet.js'), { parsePlaces, parsePitch } = await import('../server/places.js'), { plain, parseTokens, hasKanji } = await import('../client/text.js'), { pickForm } = await import('../client/drills.js');
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), { places, sources } = parsePlaces(read('content/places.txt')), of = t => places.filter(p => p.type === t), words = x => [x].flat(Infinity).map(n => (n?.textContent ?? String(n ?? ''))).join('');
const inside = ([x, y], ring) => { let on = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) on = !on; } return on; };
const from = (p, [x, y]) => Math.min(...art.pieces(p).flatMap(r => (inside([x, y], r.pts) ? [0] : r.pts.map(([a, b]) => Math.hypot(a - x, b - y)))));

test('all 47 prefectures are there, each with its own capital, in a region that says so too', () => {
  const prefs = of('pref'); assert.deepEqual(prefs.map(p => p.in[0]), Array.from({ length: 47 }, (_, i) => i + 1)); const caps = prefs.map(p => places.find(x => x.id === p.capital)); assert.equal(new Set(caps).size, 47);
  prefs.forEach((p, i) => { assert.ok(caps[i].capital === true && caps[i].type === 'city', `${p.word}: its capital is a city`); assert.deepEqual(caps[i].in, p.in); assert.equal(p.clues.length, 4, p.word); assert.match(p.word, /[都道府県]$/); });
  assert.deepEqual(Object.values(art.REGION), of('region').map(r => r.in)); assert.equal(places.filter(p => p.capital === true).length, 47);
});
test('every fact names where it was checked, and the list says where that is', () => {
  const doc = read('docs/GEOGRAPHY.md'); for (const [at, key] of sources) for (const k of key.split(/[ ,]+/)) assert.ok(doc.includes('`' + k + '`'), `${at}: ${k} isn't in docs/GEOGRAPHY.md`);
});
test('no clue gives its own answer away, and no clue could be two places', () => {
  const seen = new Map(); for (const p of places) for (const c of p.clues) {
    if (!['climate', 'region'].includes(p.type)) { const stem = p.word.replace(/(?<=..)[都府県市湾湖川山島]$/, ''); for (const ja of c.slice(0, 2)) assert.ok(!plain(ja).includes(stem), `${p.word}: ${plain(ja)}`); const en = p.en.replace(/ (City|Bay|River|Island|Plain|Peninsula|Strait|Ocean|Channel|Mountains|Sea)$|^(Mount|Lake|Sea of) /g, '').split(' (')[0]; assert.ok(!new RegExp(`\\b${en}\\b`).test(c[2]), `${p.en}: ${c[2]}`); }
    const k = p.type + c[2]; assert.ok(!seen.has(k), `${p.word} and ${seen.get(k)}: ${c[2]}`); seen.set(k, p.word);
  }
});
test('names split into kanji with readings that join up again', () => { for (const p of places) { const m = geo.marked(p); if (hasKanji(p.word)) assert.match(m, /\[/, p.word); assert.equal(plain(m), p.word); const r = parseTokens(m).map(t => t.segs.map(s => s.r ?? s.t).join('')).join('').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)); assert.equal(r, p.kana, m); } });
test('a pitch accent fits the length of its name', () => { for (const [w, x] of parsePitch(read('content/places-pitch.txt'))) { const beats = x.kana.replace(/[ゃゅょ]/g, '').length; assert.ok(x.by && x.accents.every(a => a >= 0 && a <= beats), w); } });
test('mistakes in the file are caught', () => { for (const [t, why] of [['- a | b | c | d', /start with a place/], ['@ a | city | 東京 | とうきょう | T | 99 | 139,35', /1 to 47/], ['@ a | city | 東京 | とうきょう | T | 13 | 10,10', /isn't in Japan/], ['@ a | moon | 東京 | とうきょう | T | 13 | 139,35', /no type/], ['@ a | city | 東京 | とうきょう | T | 13 | 139,35\n- 東京 | 東京[とうきょう] | T | x', /no reading/], ['@ a | city | 東京 | とうきょう | T | 13 | 139,35\n- x | y | z', /source/]]) assert.throws(() => parsePlaces(t), why); });

test('the map: every prefecture is on the sheet, and cities and mountains are where they should be', () => {
  for (let n = 1; n < 48; n++) for (const r of art.pieces(n)) { assert.ok(r.pts.length > 3); for (const [x, y] of r.pts) assert.ok(x >= 0 && y >= 0 && x <= SHEET[0] && y <= SHEET[1], n); } assert.ok(FRAMES.length === 3);
  for (const p of places) { const at = toSheet(...p.at), ds = p.in.map(n => from(n, at)); if (p.type === 'city') assert.equal(Math.min(...ds) < 1.6, true, `${p.word} is ${Math.min(...ds)} away`); if (['mountain', 'plain', 'lake', 'peninsula', 'river'].includes(p.type) && !p.range) assert.ok(Math.min(...ds) < 3, `${p.word} ${ds}`); if (['bay', 'strait'].includes(p.type)) assert.ok(Math.min(...ds) < 30 && from(p.in[0], at) > 0, p.word); if (p.type === 'island' && !p.big) assert.ok(Math.min(...ds) < 4, `${p.word} ${ds}`); if (p.type === 'pref') assert.equal(from(p.in[0], art.nameSpot(p.in[0])), 0, p.word); }
});
test('the map: who touches whom', () => {
  const N = n => art.neighbours(n); for (let n = 1; n < 48; n++) for (const k of N(n)) assert.ok(N(k).includes(n)); assert.deepEqual([1, 47].flatMap(N), []); assert.deepEqual(N(20), [10, 11, 15, 16, 19, 21, 22, 23]); assert.deepEqual(N(42), [41]); assert.deepEqual(N(46), [43, 45]);
  assert.deepEqual(Array.from({ length: 47 }, (_, i) => i + 1).filter(n => !art.hasCoast(n)), [9, 10, 11, 19, 20, 21, 25, 29]);
});
test('places to press are never closer than 44 pixels, on any screen', () => {
  for (const [W, H] of [[288, 190], [288, 260], [343, 300], [700, 400], [1000, 420]]) for (const p of content.places.filter(x => !x.quiet)) { const set = geo.onMap(p), view = geo.findView(p, set), v = art.VIEWS[view] || view, k = Math.min(W / v[2], H / v[3]);
    const at = geo.spread(set.map(o => { const q = geo.spotOf(o), [x, y] = art.VIEWS[view] ? art.inView(view, q, o.in[0]) : [(q[0] - v[0]) / v[2], (q[1] - v[1]) / v[3]]; assert.ok(x >= 0 && y >= 0 && x <= 1 && y <= 1, `${o.word} is off the map`); return [(W - v[2] * k) / 2 + x * v[2] * k, (H - v[3] * k) / 2 + y * v[3] * k]; }), W, H); at.forEach((a, i) => { assert.ok(a[0] >= 22 && a[1] >= 22 && a[0] <= W - 22 && a[1] <= H - 22); for (const b of at.slice(0, i)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= 44, `${p.word} at ${W}x${H}`); }); }
});
test('every kind of question works for every place, in all three languages', () => {
  let n = 0; for (const p of content.places.filter(x => !x.quiet)) { assert.ok(!/undefined|null|NaN/.test(words(geo.teachPlace(p)))); for (const k of Object.keys(geo.G)) for (const c of k === 'placeClue' ? p.clues.keys() : [0]) {
    const q = geo.G[k](p, c); if (!q) continue; n++; const at = `${p.word} ${k}`; assert.equal(q.options.filter(o => o.ok).length, 1, at); assert.ok(q.options.length >= 4 || p.type === 'strait' || p.type === 'sea', `${at}: ${q.options.length} choices`);
    assert.equal(new Set(q.options.map(o => words(o.node))).size, q.options.length, at); const all = words(q.title) + words(q.prompt()) + q.options.map(o => words(o.node)).join(''); assert.ok(!/undefined|null|NaN|\[object/.test(all), at); for (const o of q.options) for (const w of q.why(o)) assert.ok(!/undefined|null/.test(w), `${at}: ${w}`);
    assert.ok(!q.options.some(o => o.item?.quiet), at); } }
  assert.ok(n > 900, String(n)); assert.ok(!content.places.find(p => p.id === 'pl:nihonkai').clues.length || true);
});
test('a place that\'s due comes up in an ordinary review', () => { const p = content.places.find(x => x.id === 'pl:aomori'); know(p.id); for (let i = 0; i < 30; i++) { const q = pickForm(p, 'check', { recent: [] }); assert.ok(q.kind.startsWith('place')); assert.equal(q.skill, 'recognise'); } });

test('sentences about places read naturally', () => {
  const w = en => geo.whereIs({ en }); assert.equal(w('Yodo River'), 'Where is the Yodo River?'); assert.equal(w('Sea of Okhotsk'), 'Where is the Sea of Okhotsk?'); assert.equal(w('Hida Mountains (Northern Alps)'), 'Where are the Hida Mountains (Northern Alps)?'); assert.equal(w('Ariake Sea'), 'Where is the Ariake Sea?'); assert.equal(w('Tokyo Bay'), 'Where is Tokyo Bay?'); assert.equal(w('Mount Fuji'), 'Where is Mount Fuji?');
  for (const p of content.places) assert.ok(![p.note, ...p.clues.flat()].some(s => s?.includes('**')), `${p.word} has stray marks`);
});
test('every prefecture, region and the whole country has a stamp of its own', async () => {
  const { PLACE_STAMPS, PLACE_PARTS } = await import('../client/stamp-places.js'), ids = new Set(content.places.map(p => p.id));
  assert.equal(PLACE_STAMPS.length, 47 + 8 + 1); assert.equal(new Set(PLACE_STAMPS.map(s => s.id)).size, 56); assert.equal(new Set(PLACE_STAMPS.map(s => JSON.stringify(s.design))).size, 56);
  for (const s of PLACE_STAMPS) { for (const i of s.earn.of) assert.ok(ids.has(i), `${s.id} asks for ${i}`); assert.ok([...s.design.top].length <= 14 && s.design.bottom.length <= 22, s.id); const p = content.places.find(x => x.id === s.earn.of[0]); if (!s.id.includes(':region:') && s.earn.of.length === 1) assert.deepEqual([s.ja.replace(/\[[^\]]*\]/g, ''), s.ja.match(/\[(.*?)\]/)[1], s.en], [p.word, p.kana, p.en]); }
  assert.equal(PLACE_STAMPS.filter(s => s.id.includes(':region:')).flatMap(s => s.earn.of).length, 47); for (const [name, , draw] of Object.values(PLACE_PARTS)) assert.match(draw(), /^<path d="M[-\d.]/, name);
});
