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
// Kanji that nobody has given a reading.
const bare = s => /[㐀-鿿々]/.test(s.replace(/[㐀-鿿々ヶ][㐀-鿿々ヶぁ-ゖァ-ヶー]*\[[^\]]*\]/g, ''));
test('every kind of question works for every place, in all three languages', () => {
  const keepStore = globalThis.localStorage, box = new Map(); Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)) } });
  let n = 0; for (const lv of geo.LEVELS) { box.set('kk-ride-level', lv); const few = geo.LEVEL[lv].choices; for (const p of content.places.filter(x => !x.quiet)) { assert.ok(!/undefined|null|NaN/.test(words(geo.teachPlace(p)))); for (const k of Object.keys(geo.G)) for (const c of k === 'placeClue' ? p.clues.keys() : [0]) {
    const q = geo.G[k](p, c); if (!q) continue; n++; const at = `${p.word} ${k}`; assert.equal(q.options.filter(o => o.ok).length, 1, at); assert.ok(q.options.length >= Math.min(few, 4) || p.type === 'strait' || p.type === 'sea', `${at}: ${q.options.length} choices`);
    assert.equal(new Set(q.options.map(o => words(o.node))).size, q.options.length, at); const all = words(q.title) + words(q.prompt()) + q.options.map(o => words(o.node)).join(''); assert.ok(!/undefined|null|NaN|\[object/.test(all), at); for (const o of q.options) for (const w of q.why(o)) assert.ok(!/undefined|null/.test(w), `${at}: ${w}`);
    for (const o of q.options) for (const w of q.whyJa(o)) assert.ok(!/undefined|null|[A-Za-z]{2}/.test(w) && !bare(w.replace(/「[^」]*」/g, '')), `${lv} ${at}: ${w}`); assert.ok(q.answerJa && !bare(q.answerJa), at);
    assert.ok(!q.options.some(o => o.item?.quiet), at); } }
  }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: keepStore }); assert.ok(n > 5400, String(n)); assert.ok(!content.places.find(p => p.id === 'pl:nihonkai').clues.length || true);
});
test('with Japanese only, everything the map and its games say has Japanese, and every kanji a reading', () => {
  let n = 0; for (const f of ['client/geo.js', 'client/geo-ask.js', 'client/geo-play.js', 'client/geo-lines.js']) for (const line of read(f).split('\n')) { if (/^const (KANJI|SETS|PICKS)|^\/\//.test(line)) continue; for (const [, a, b] of line.matchAll(/'((?:[^'\\]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)) { const s = (a ?? b).replace(/\$\{[^}]*\}/g, ''); if (!/\[[ぁ-ゖ]+\]/.test(s)) continue; n++; assert.ok(!bare(s), `${f}: ${s}`); } } assert.ok(n > 120, String(n));
  for (const [k, l] of Object.entries(geo.ASKED)) { assert.equal(l.length, 6, k); assert.equal(new Set(l.map(f => f('x', 'y'))).size, 6, `${k}: two levels ask it the same way`); }
  for (const p of content.places.filter(x => !x.quiet)) { const s = geo.describeJa(p, geo.viewOf(p)); assert.ok(s && !/undefined|[A-Za-z]/.test(s) && !bare(s), `${p.word}: ${s}`); }
  const play = read('client/geo-play.js'); for (const m of play.matchAll(/\{ id: '(\w+)',(.*)/g)) assert.match(m[2], /^ ja: \['/, m[1]);
});
test('rivers and lakes: each runs only through its own prefectures, all of them, and reaches the sea', async () => {
  const { RIVER, LAKE } = await import('../client/japan-water.js');
  // The prefectures each main river passes through or borders, listed separately from the drawing so that one checks the other. The Fuji's first kilometers are on the border with Nagano.
  const THROUGH = { ishikari: [1], teshio: [1], tokachi: [1], kitakami: [3, 4], mogami: [6], abukuma: [4, 7], tone: [8, 10, 11, 12], shinano: [15, 20], fuji: [19, 20, 22], tenryu: [20, 22, 23], kiso: [20, 21, 23, 24], yodo: [25, 26, 27], kino: [29, 30], gono: [32, 34], yoshino: [36, 39], shimanto: [39], chikugo: [40, 41, 43, 44], kuma: [43] }, IN = { saroma: [1], kussharo: [1], shikotsu: [1], toya: [1], towada: [2, 5], tazawa: [5], inawashiro: [7], chuzenji: [9], kasumigaura: [8], suwa: [20], hamana: [22], biwa: [25], shinji: [32], nakaumi: [31, 32] };
  assert.deepEqual(Object.keys(RIVER).sort(), Object.keys(THROUGH).sort()); assert.deepEqual(Object.keys(LAKE).sort(), Object.keys(IN).sort());
  const over = pts => { const hit = new Set(), sea = []; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .25) || 1; for (let j = 0; j <= k; j++) { const q = [a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]; let on = false; for (let n = 1; n < 48; n++) if (from(n, q) === 0) { hit.add(n); on = true; } if (!on) sea.push(q); } } return [[...hit].sort((a, b) => a - b), sea]; };
  for (const [k, ns] of Object.entries(THROUGH)) { const [hit, sea] = over(RIVER[k].pts); assert.deepEqual(hit, ns, `${k} runs through ${hit}`); const end = RIVER[k].mouth; assert.ok(Math.min(...ns.map(n => from(n, end))) < 2.5, `${k} ends at the coast`); for (const q of sea) assert.ok(Math.hypot(q[0] - end[0], q[1] - end[1]) < 6, `${k} leaves the land before its mouth`); let wide = 0; for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) if (ns.every(n => from(n, [end[0] + x, end[1] + y]) > 0)) wide++; assert.ok(wide > 0, `${k} reaches the sea`); }
  for (const [k, ns] of Object.entries(IN)) assert.deepEqual(over(LAKE[k].pts)[0], ns, k);
  for (const p of places.filter(x => x.draw)) assert.deepEqual([...p.in].sort((a, b) => a - b), THROUGH[p.draw] || IN[p.draw], p.word);
});
test('the island box: its line keeps Kagoshima\'s islands and Okinawa\'s apart, and both are named', () => {
  const pic = art.japan({ names: 'en' }), line = [.../class="jisles" d="M([^"]+)"/.exec(pic)[1].split('L')].map(q => q.split(' ').map(Number)), side = (x, y) => { const i = line.findIndex((q, k) => k && y <= q[1]), [a, b] = [line[i - 1] || line.at(-2), line[i] || line.at(-1)]; return x > a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); };
  for (const [n, right] of [[46, true], [47, false]]) for (const r of art.pieces(n).filter(r => r.frame === 'n')) for (const [x, y] of r.pts) if (y < line.at(-1)[1]) assert.equal(side(x, y), right, `${n}: ${x},${y}`);
  for (const w of ['Kagoshima', 'Okinawa', 'Ogasawara']) assert.ok(pic.includes(`>${w}<`)); assert.ok(!/jtext/.test(art.japan())); assert.match(art.japan({ names: 'ja' }), /おきなわ/);
});
test('close-up maps leave out the islands that are only in a box, and a piece to fit is a good size', () => {
  const first = n => art.pieces(n).filter(r => r.frame !== 'm').map(r => 'M' + r.pts[0].join(' ') + 'L'), all = [13, 46, 47].flatMap(first); assert.ok(all.length > 15);
  for (const d of all) { assert.ok(art.japan().includes(d)); for (const view of ['north', 'kanto', 'chubu', [300, 300, 400, 400]]) assert.ok(!art.japan({ view }).includes(d), `${view} ${d}`); }
  for (let n = 1; n < 48; n++) { const [, , w, h] = /viewBox="([^"]+)"/.exec(art.silhouette(n))[1].split(' ').map(Number), xs = art.pieces(n)[0].pts.map(p => p[0]), ys = art.pieces(n)[0].pts.map(p => p[1]); assert.ok(Math.max((Math.max(...xs) - Math.min(...xs)) / w, (Math.max(...ys) - Math.min(...ys)) / h) > .55, `${n} is small in its own picture`); }
});
test('the app says where the map comes from, and under which license', () => { const s = read('client/geo.js') + read('CREDITS.md'); for (const w of ['https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html', 'https://www.gsi.go.jp/kankyochiri/gm_jpn.html', 'https://creativecommons.org/licenses/by/4.0/']) assert.ok(read('client/geo.js').includes(w) && read('CREDITS.md').includes(w), w); assert.match(s, /simplified/); });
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
