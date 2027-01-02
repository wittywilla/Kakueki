// My Room, the shop and everything in it: what can be had, what it costs, who can have it, and where it can go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { SHOP, WORN, EARN, GOAL_POINTS } from '../client/shop.js';
import { THINGS, THEMES, GROUPS, thingOf, hangs } from '../client/things.js';
import { ROOMS, WALKS, roomOf } from '../client/house.js';
import { RAILS, START, LOOKS, MOST, railOf, railsFor, boxOf, inRoom, wrong, nearest, findRoom, move, putAway, repair, tidyRoom, earnedBy, reached, howEarned } from '../client/room-rules.js';
import { HATS, OUTFITS, GLASSES, NECKS, BAGS } from '../client/wear.js';
import { segments, plain, hasKanji } from '../client/text.js';
import { createApp } from '../server/index.js';
globalThis.addEventListener ??= () => {}; globalThis.Audio ??= class {}; globalThis.document ??= { addEventListener() {}, documentElement: { dataset: {} } }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); // card-more.js can make a sound, and the sound page wants a browser
const { DESIGNS, CASES, CHARMS, gateBits } = await import('../client/card-more.js');
const K = s => createHash('sha256').update(s).digest('hex'), as = (name, pw) => ({ name, salt: K('s' + pw).slice(0, 32), key: K(pw), recovery: K('r' + pw) }), client = new URL('../client/', import.meta.url);
const everything = () => true, listed = SHOP.filter(x => x.ja), objects = THINGS.filter(t => t.type === 'room');

// ---- the catalogue ----
test('every id is used once, and everything has a way to get it', () => {
  const seen = new Set(); for (const x of SHOP) { assert.ok(!seen.has(x.id), `${x.id} is there twice, so buying one would give both`); seen.add(x.id); assert.match(x.id, /^[a-z0-9-]{2,40}$/); }
  for (const x of SHOP) { assert.equal([x.price !== undefined, !!x.earn, !!x.days].filter(Boolean).length, 1, x.id); if (x.price !== undefined) assert.ok(Number.isInteger(x.price) && x.price >= 0, x.id); if (x.earn) assert.ok(howEarned(x.earn).length > 8, x.id); }
  assert.ok(objects.length >= 140, `${objects.length} objects`); for (const t of objects) assert.ok(THEMES.some(h => h.id === t.theme), t.id);
  const kinds = new Set(['room', ...GROUPS.flatMap(g => g.types)]); for (const x of SHOP) assert.ok(kinds.has(x.type), x.type);
  for (const type of WORN) assert.ok(SHOP.some(x => x.type === type && x.price === 0), `there's a free ${type}, so it can be taken off`); for (const type of LOOKS) assert.equal(SHOP.filter(x => x.type === type && x.price === 0).length, 1, `one free ${type}`);
});
test('every thing teaches its word: a reading for every kanji, a note and a sentence', () => {
  const read = (id, s) => { for (const q of segments(s)) assert.ok(!hasKanji(q.t) || q.r, `${id}: ${q.t} has no reading`); };
  for (const x of listed) { assert.ok(x.note?.length > 15 && x.ex?.length === 2, x.id); [x.ja, x.note, x.ex[0]].forEach(s => read(x.id, s)); assert.ok(!/\bhe\b|\bshe\b|\bhis\b|\bher\b/i.test(x.note) || x.id === 'kokedama', `${x.id}: ${x.note}`); assert.ok(!/[—–]/.test(x.note + x.ex[1] + x.name), x.id); }
  for (const r of ROOMS) { read(r.id, r.ja); read(r.id, r.about); for (const f of r.fixed) [f.ja, f.note, f.ex[0]].forEach(s => read(f.id, s)); } for (const w of WALKS) for (const s of w.steps) { read(w.id, s.text); if (s.say) read(w.id, s.say[0]); }
});
test('prices: something in reach in the first days, and something to look forward to after a year', () => {
  const costs = listed.filter(x => x.price > 0).map(x => x.price).sort((a, b) => a - b), all = costs.reduce((a, b) => a + b, 0), day = EARN.tap + 20 * EARN.answer + GOAL_POINTS;
  assert.ok(costs.filter(c => c <= day).length >= 15, 'plenty for one day of study'); for (let have = day; have < 2000; have *= 1.6) assert.ok(costs.filter(c => c > have / 1.6 && c <= have).length >= 3, `something new between ${Math.round(have / 1.6)} and ${Math.round(have)} points`);
  assert.ok(all > 16000, 'a steady year doesn\'t buy it all'); assert.ok(costs.at(-1) <= 2500, 'nothing takes more than about two months'); assert.ok(costs.every(c => c % 5 === 0));
});
test('everything has a picture', async () => {
  const art = {}; for (const f of readdirSync(client).filter(f => /^room-art-|^room-looks/.test(f))) Object.assign(art, (await import(new URL(f, client))).default);
  for (const t of THINGS.filter(t => t.w)) { assert.ok(art[t.id], `${t.id} isn't drawn`); assert.doesNotMatch(art[t.id], /undefined|NaN|\[object|=>/, t.id); } for (const id of Object.keys(art)) assert.ok(thingOf(id), `${id} is drawn but isn't in the list`);
  for (const [type, set] of [['outfit', OUTFITS], ['glasses', GLASSES], ['neck', NECKS], ['bag', BAGS], ['case', CASES], ['charm', CHARMS]]) for (const x of SHOP.filter(x => x.type === type && !x.id.startsWith('bare-'))) assert.ok(set[x.id], x.id);
  for (const x of THINGS.filter(x => x.type === 'hat' && !x.id.startsWith('bare-'))) assert.ok(HATS[x.id], x.id); for (const x of THINGS.filter(x => x.type === 'design')) assert.ok(DESIGNS[x.id], x.id); for (const x of SHOP.filter(x => x.type === 'gate' && x.price !== 0)) assert.ok(gateBits(x.id), x.id);
  assert.doesNotMatch(JSON.stringify([HATS, OUTFITS, GLASSES, NECKS, BAGS, DESIGNS, CASES, CHARMS]), /undefined|NaN|\[object| id=/);
});
test('the app keeps every new file for offline use', () => {
  const sw = readFileSync(new URL('sw.js', client), 'utf8'); for (const f of readdirSync(client).filter(f => /^(room|house|wear|goods|things|good-pic|collect|wardrobe|card-more|station-goods)[\w-]*\.(js|css)$/.test(f))) assert.ok(sw.includes(`'/${f}'`), f);
});
test('card writing can be read on every new design', () => {
  const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; }, ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  for (const [id, d] of Object.entries(DESIGNS)) { assert.ok(ratio(d.c, d.t || '#ffffff') >= 4.5, id); assert.ok(ratio(d.b, d.bt || '#ffffff') >= 4.5, id); }
});

// ---- where things can go ----
test('everything fits somewhere, and lands where it belongs', () => {
  for (const t of objects) { const s = findRoom(t.id, []) || null; assert.ok(s, `${t.id} fits nowhere`); assert.equal(wrong(s, []), null, t.id); const r = railOf(s[1], []); assert.ok(t.at.includes(r.kind)); if (r.hang) assert.ok(r.y + t.h < 640, t.id); else assert.ok(r.y - t.h >= 0, `${t.id} goes through the ceiling`); }
  for (const id of ['geta']) for (const r of railsFor(thingOf(id), [])) assert.ok(['step', 'garden'].includes(r.kind), 'footwear never goes on the floor of the house');
  for (const t of objects.filter(t => hangs(t))) assert.ok(t.at.every(k => ['scroll', 'wall', 'eave', 'toko', 'shelf', 'table'].includes(k)), t.id);
});
test('things never overlap on a rail or hide each other', () => {
  let house = [...START.things]; for (const t of objects) { const s = findRoom(t.id, house.filter(q => q[0] !== t.id)); if (s && !house.some(q => q[0] === t.id)) house.push(s); }
  assert.ok(house.length > 60, `${house.length} things fit at once`); for (const s of house) assert.equal(wrong(s, house), null, `${s}`); assert.ok(house.length < MOST);
  assert.deepEqual(repair(house), repair(repair(house)), 'loading a room twice changes nothing'); assert.equal(repair(house).length, house.length, 'and nothing goes missing');
  const rooms = new Set(house.map(s => railOf(s[1], house).in)); assert.equal(rooms.size, new Set(RAILS.map(r => r.in)).size, 'every room has something in it');
});
test('a table takes along what\'s on it', () => {
  const t = [['chabudai', 'mid', 640], ['ocha', 'on:chabudai', 620]]; assert.deepEqual(move(t, ['chabudai', 'mid', 800]).find(s => s[0] === 'ocha'), ['ocha', 'on:chabudai', 780]); assert.deepEqual(putAway(t, 'chabudai'), []);
  assert.equal(boxOf(t[1], t).y1, railOf('mid', t).y - thingOf('chabudai').top.y, 'and it stands on top'); assert.equal(wrong(['ocha', 'on:chabudai', 900], t), 'edge'); assert.equal(wrong(['ocha', 'mid', 400], t), 'kind'); assert.equal(nearest('ocha', 'on:chabudai', 9999, t) <= 640 + thingOf('chabudai').top.half, true);
});
test('a saved house from another version is mended, never refused', () => {
  const t = repair([['gone', 'mid', 5], ['chabudai', 'mid', 99999], ['zabuton', 'nowhere', 5], ['ocha', 'on:kotatsu', 1], ['chabudai', 'mid', 5], 'x', null].filter(Array.isArray)); assert.deepEqual(t.map(s => s[0]).sort(), ['chabudai', 'ocha', 'zabuton']); for (const s of t) assert.equal(wrong(s, t), null);
  assert.deepEqual(repair(START.things, () => false), [], 'and only what someone owns');
  const r = tidyRoom({ place: 'room', name: '  a\n b ', look: { mats: 'mats-ao', walls: 'mats-ao', view: '__proto__' }, things: [['chabudai', 'mid', 640, 'more'], ['chabudai', 'mid', 1], ['hat-beret', 'mid', 1], ['zabuton', 'mid', 1.5], ['zabuton', '<b>', 1], [{}, 'mid', 1], null] }, everything);
  assert.deepEqual(r, { place: 'room', name: 'a b', look: { mats: 'mats-ao' }, things: [['chabudai', 'mid', 640]] }); for (const place of ['room:0', 'room:7', 'x', null, 'station/../']) assert.equal(tidyRoom({ place }, everything), null);
  assert.deepEqual(tidyRoom({ place: 'station', look: { mats: 'mats-ao' }, things: [['st-soba', 'event', 0], ['chabudai', 'event', 0]] }, everything), { place: 'station', name: '', look: {}, things: [['st-soba', 'event', 0]] });
});
test('every room can be looked round, and every walk points at something', () => {
  assert.deepEqual([...new Set(RAILS.map(r => r.in))].sort(), ROOMS.map(r => r.id).sort()); for (const r of ROOMS) { assert.ok(r.fixed.length >= 4, r.id); assert.equal(new Set(r.fixed.map(f => f.id)).size, r.fixed.length); for (const f of r.fixed) { const [x, y, w, h] = f.box; assert.ok(x >= 0 && y >= 0 && x + w <= 1400 && y + h <= 640, `${r.id} ${f.id}`); assert.ok(w >= 24 && h >= 24, `${r.id} ${f.id} is too small to tap`); } }
  for (const w of WALKS) { assert.ok(w.steps.length > 2, w.id); const room = ROOMS.find(r => w.steps.every(s => !s.at || r.fixed.some(f => f.id === s.at) || thingOf(s.at))); assert.ok(room, w.id); } assert.ok(roomOf('bath') && !roomOf('attic')); assert.deepEqual(inRoom(START.things, 'bath'), []);
});
test('what\'s earned is counted from real study', () => {
  const none = { words: 0, kanji: 0, kana: 0, grammar: 0, days: 0, answers: 0, stories: 0, quests: 0, endings: 0, talks: 0, exams: 0, writing: 0, people: 0, stops: {} }; assert.deepEqual(earnedBy(none), []);
  const all = { ...none, stops: Object.fromEntries(['KANA', 'N5', 'N4', 'N3', 'N2', 'N1'].map(l => [l, [30, 30]])) }; for (const k of Object.keys(none)) if (k !== 'stops') all[k] = 1e6; assert.equal(earnedBy(all).length, THINGS.filter(t => t.earn).length, 'everything can be earned');
  assert.equal(reached({ what: 'line', of: 'N5' }, { stops: { N5: [29, 30] } }), 0); assert.equal(reached({ what: 'stops', n: 50 }, { stops: { N5: [30, 30], N4: [12, 40] } }), 42);
});

// ---- the server ----
test('buying, gifts and rooms on the server', async t => {
  const { server, db, content } = createApp({ dataDir: ':memory:', allowSignup: true }); await new Promise(r => server.listen(0, '127.0.0.1', r)); t.after(() => { server.close(); server.closeAllConnections(); db.close(); }); const base = `http://127.0.0.1:${server.address().port}`;
  const user = async name => { let cookie = ''; const call = async (method, p, body) => { const r = await fetch(base + p, { method, headers: { cookie, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) }); cookie = r.headers.get('set-cookie')?.split(';')[0] || cookie; return { status: r.status, body: await r.json().catch(() => null) }; }; const r = await call('POST', '/api/signup', as(name, 'long-enough-1')); assert.equal(r.status, 200, JSON.stringify(r.body)); return call; };
  const me = await user('Aki'), id = db.prepare('SELECT id FROM users').get().id, points = async () => (await me('GET', '/api/state')).body.wallet.points, give = n => db.prepare('INSERT INTO wallet VALUES(?,?,?,0)').run(id, 'test:' + Math.random(), n), price = k => SHOP.find(x => x.id === k).price;
  assert.equal((await me('POST', '/api/buy', { id: 'chabudai' })).status === 400 || price('chabudai') === 0, true);
  // Nobody can have what they can't pay for, or what has to be earned.
  for (const k of ['kinbyobu', 'mokei-n5', 'kippu', 'kabuto']) assert.equal((await me('POST', '/api/buy', { id: k })).status, 400, k); for (const k of ['nonsense', '__proto__', 'constructor']) assert.equal((await me('POST', '/api/buy', { id: k })).status, 404, k); assert.equal(await points(), 0);
  give(400); const before = await points(), both = await Promise.all(Array.from({ length: 8 }, () => me('POST', '/api/buy', { id: 'furin' }))); assert.ok(both.every(r => r.status === 200)); assert.equal(await points(), before - price('furin'), 'eight taps at once pay once');
  assert.equal((await me('POST', '/api/buy', { id: 'furin' })).status, 200); assert.equal(await points(), before - price('furin'), 'and so does coming back later');
  // Two devices, enough points for one of two things.
  db.prepare("DELETE FROM wallet WHERE key LIKE 'test:%'").run(); give(price('furin') + 120); const two = await Promise.all([me('POST', '/api/buy', { id: 'wear-amagappa' }), me('POST', '/api/buy', { id: 'hat-kokkubo' })]); assert.deepEqual(two.map(r => r.status).sort(), [200, 400]); assert.equal(await points(), 0); assert.ok(await points() >= 0);
  // Clothes go on as they're bought, objects don't, and anything can be taken off again for nothing.
  give(1000); assert.equal((await me('POST', '/api/buy', { id: 'megane-maru' })).body.settings.glasses, 'megane-maru'); assert.equal((await me('POST', '/api/buy', { id: 'kokeshi' })).body.settings.room, undefined); const mid = await points(); assert.equal((await me('POST', '/api/buy', { id: 'bare-glasses' })).body.settings.glasses, 'bare-glasses'); assert.equal(await points(), mid);
  const set = await me('POST', '/api/settings', { glasses: 'megane-monokuru', outfit: 'wear-haori', theme: 'dark' }); assert.equal(set.body.glasses, 'bare-glasses', 'settings can\'t dress Mike in what isn\'t owned'); assert.equal(set.body.outfit, two[0].status === 200 ? 'wear-amagappa' : undefined);
  // A gift comes from counting, and stays.
  assert.deepEqual((await me('POST', '/api/gifts', {})).body.fresh, []); const line = content.stations[0].items; await me('POST', '/api/reviews', { reviews: line.map((item, i) => ({ id: 'r' + i, item, skill: 'recognise', rating: 3, ts: Date.now() })) });
  assert.ok((await me('POST', '/api/gifts', {})).body.fresh.includes('kippu'), 'the first stop gives the first ticket'); assert.deepEqual((await me('POST', '/api/gifts', {})).body.fresh, [], 'once'); db.prepare('DELETE FROM cards WHERE user=?').run(id); await me('POST', '/api/gifts', {}); assert.ok((await me('GET', '/api/state')).body.wallet.owned.includes('kippu'), 'nothing is ever taken back');
  // Rooms: only what's owned, and the newest wins.
  const now = Date.now(), save = (ts, x, more) => me('POST', '/api/room', { place: 'room', name: '', look: {}, things: [['kokeshi', 'shelf1', x], ['kinbyobu', 'back', 400]], ts, ...more }), kept = r => r.body.rooms.find(q => q.place === 'room').things;
  assert.deepEqual(kept(await save(now - 1000, 460)), [['kokeshi', 'shelf1', 460]]); assert.deepEqual(kept(await save(now - 5000, 430)), [['kokeshi', 'shelf1', 460]], 'a late arrival changes nothing'); assert.deepEqual(kept(await save(now - 500, 470)), [['kokeshi', 'shelf1', 470]]); assert.equal((await save(now, 1, { place: 'room:9' })).status, 400);
  assert.deepEqual(kept(await save(now + 1e9, 480)), [['kokeshi', 'shelf1', 480]]); assert.ok((await me('GET', '/api/state')).body.rooms[0].ts <= Date.now(), 'a clock that\'s ahead can\'t lock the room');
  // It all comes along in an export, and somebody else sees none of it.
  assert.equal((await me('GET', '/api/export')).body.rooms.length, 1); const other = await user('Ben'), s = (await other('GET', '/api/state')).body; assert.deepEqual(s.rooms, []); assert.ok(!s.wallet.owned.includes('kokeshi'));
});

// ---- the house as a guide ----
test('no four corners of the mats ever meet, which is a layout for sad occasions', async () => {
  const { MATS } = await import('../client/room-scene.js'), { SIX } = await import('../client/house-art.js');
  for (const rows of [MATS, SIX]) { for (let y = 1; y < rows.length; y++) for (let x = 1; x < rows[0].length; x++) assert.ok(new Set([rows[y - 1][x - 1], rows[y - 1][x], rows[y][x - 1], rows[y][x]]).size < 4, `${rows} at ${x},${y}`); const n = {}; for (const m of rows.join('')) n[m] = (n[m] || 0) + 1; assert.ok(Object.values(n).every(k => k === 2), 'every mat is two squares'); }
});
test('the house can be read in Japanese alone, at two levels', async () => {
  const { NOTES, WALKS_JA, PAGE } = await import('../client/house-ja.js'), read = (id, s) => { for (const q of segments(s)) assert.ok(!hasKanji(q.t) || q.r, `${id}: ${q.t} has no reading`); }, want = ROOMS.flatMap(r => [r.id, ...r.fixed.map(f => `${r.id}/${f.id}`)]);
  assert.deepEqual(Object.keys(NOTES).sort(), want.sort()); for (const [k, two] of Object.entries(NOTES)) { assert.equal(two.length, 2, k); two.forEach(s => { read(k, s); assert.ok(!/[a-z]{3}/i.test(s), k); }); }
  for (const w of WALKS) { const [name, steps] = WALKS_JA[w.id]; assert.equal(steps.length, w.steps.length, w.id); [name, ...steps].forEach(s => read(w.id, s)); } for (const [k, s] of Object.entries(PAGE)) read(k, s);
});
test('every panel works, and every task can be done', async () => {
  const { PANELS, panelOf } = await import('../client/panels.js'), read = (id, s) => { for (const q of segments(s)) assert.ok(!hasKanji(q.t) || q.r, `${id}: ${q.t} has no reading`); };
  for (const p of PANELS) { const ids = p.keys.map(k => k.id); assert.equal(new Set(ids).size, ids.length); assert.ok(roomOf(p.room), p.id); for (const s of [p.ja, p.easy, p.idle]) read(p.id, s); for (const k of p.keys) { for (const s of [k.ja, k.easy, k.screen]) read(`${p.id} ${k.id}`, s); assert.ok(k.by || k.screen, k.id); assert.ok(k.note.length > 15); } for (const t of p.tasks) { read(p.id, t.ja); assert.ok(t.ask && t.keys.length && t.keys.every(k => ids.includes(k)), t.ask); } }
  for (const r of ROOMS) for (const f of r.fixed) if (f.panel) assert.ok(panelOf(f.panel), f.id);
});
test('three homes, each with a plan and a picture of everything in it', async () => {
  const { HOMES, DECODE } = await import('../client/homes.js'), art = (await import('../client/homes-art.js')).default, read = (id, s) => { for (const q of segments(s)) assert.ok(!hasKanji(q.t) || q.r, `${id}: ${q.t} has no reading`); }; assert.equal(HOMES.length, 3);
  for (const h of HOMES) { for (const s of [h.ja, h.whereJa, h.easy, ...h.facts.flatMap(f => [f[1], f[3]]), ...h.items.flatMap(i => [i.ja, i.note, i.easy, i.ex[0]])]) read(h.id, s); for (const i of h.items) assert.ok(art[i.id], i.id);
    for (const p of h.plans) for (const [a, kana, x, y, w, d] of p.rooms) { assert.ok(!hasKanji(a) || kana, a); assert.ok(x >= 0 && y >= 0 && x + w <= p.w && y + d <= p.h); for (const [b, , x2, y2, w2, d2] of p.rooms) if (a !== b) assert.ok(x + w <= x2 || x2 + w2 <= x || y + d <= y2 || y2 + d2 <= y, `${h.id}: ${a} and ${b} overlap`); } } DECODE.forEach(d => { read(d[0], d[0]); read(d[0], d[1]); });
});
test('nothing here makes its own way to the speakers', () => {
  for (const f of readdirSync(client).filter(f => /^(room|house|home|card-more|collect|things|goods|panels|wardrobe)/.test(f) && f.endsWith('.js'))) assert.ok(!/AudioContext|new Audio\(/.test(readFileSync(new URL(f, client), 'utf8')), f);
});
test('the collection and wardrobe have all their words in Japanese, each kanji with a reading', async () => {
  const { SHELF } = await import('../client/house-ja.js'), { THEMES, GROUPS } = await import('../client/things.js');
  for (const x of [...THEMES, ...GROUPS]) assert.ok(SHELF[x.id], x.id);
  for (const [k, v] of Object.entries(SHELF)) assert.doesNotMatch(v.replace(/[一-龠々]+\[[ぁ-ん]+\]/g, ''), /[一-龠]/, k);
});
