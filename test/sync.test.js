// Several devices that share one account, with the same code the apps run. Each device here is the desktop app's own server. mobile/test/sync.test.js does the phones.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto'; import { createServer } from 'node:http'; import { mkdtempSync, readFileSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { runExample } from './syncing.mjs'; import { createApp } from '../server/index.js'; import { choose, follow, round, undo } from '../client/rounds.js'; import { rework } from '../server/carried.js'; import { review } from '../server/fsrs.js';
const DAY = 86400000, K = s => createHash('sha256').update(s).digest('hex'), zone = new Date().getTimezoneOffset(), dayOf = ts => new Date(ts - zone * 60000).toISOString().slice(0, 10), rnd = () => Math.random().toString(36).slice(2, 12);
async function open(t, desktop, more) {
  const dir = mkdtempSync(join(tmpdir(), 'kk-sync-')); if (desktop) process.env.KAKUEKI_DESKTOP = '1'; const app = createApp({ dataDir: dir, allowSignup: true, ...more }); delete process.env.KAKUEKI_DESKTOP; await new Promise(r => app.server.listen(0, '127.0.0.1', r)); const at = `http://127.0.0.1:${app.server.address().port}`;
  t.after(() => { app.server.close(); app.server.closeAllConnections(); try { app.db.close(); } catch {} rmSync(dir, { recursive: true, force: true }); });
  const as = (cookie = '') => { const ask = async (path, body) => { const r = await fetch(`${at}/api/${path}`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body) }), c = r.headers.get('set-cookie'); if (c) cookie = ask.cookie = c.split(';')[0]; const d = await r.json(); if (!r.ok) throw Object.assign(new Error(d.error), { status: r.status, data: d }); return d; }; return ask; };
  const who = async (name, old) => { const ask = as(); await ask(old ? 'login' : 'signup', { name, ...(!old && { salt: K(name).slice(0, 32), recovery: K('r' + name) }), key: K(name) }); return ask; }; return { app, at, who };
}
// A device of its own, and its way to the server, which can be switched off or cut short.
async function device(t, hub, name = 'Cat') {
  const own = await open(t, true), me = await own.who('Me'), local = async (path, body) => me(path, body && !path.startsWith('sync') ? { era: (await me('sync')).era, ...body } : body), // as the page does
    there = await hub.who(name, hub.known?.has(name)); (hub.known ??= new Set()).add(name); Object.defineProperty(local, 'cookie', { get: () => me.cookie }); const d = { app: own.app, at: own.at, local, there, off: false, cut: null };
  d.ask = async (path, body) => { if (d.off) throw Object.assign(new Error('off'), { lost: true }); const r = await there(path, body); if (d.cut?.(path, body)) { d.cut = null; throw Object.assign(new Error('cut'), { lost: true }); } return r; };
  d.sync = () => round(local, d.ask); d.join = how => choose(local, d.ask, how, { key: K(name), link: { url: hub.at, user: name, cookie: there.cookie, auto: true } });
  d.study = (ids, o = {}) => local('reviews', { reviews: ids.map(item => ({ id: o.id || rnd(), item, skill: 'recognise', rating: o.rating || 3, ts: o.ts || Date.now(), source: 'lesson' })), day: dayOf(o.ts || Date.now()), zone }); return d;
}
const look = async ask => { const e = await ask('export'), sort = (l, f) => l.map(x => JSON.stringify(Object.entries(x).sort())).sort(); return { settings: Object.fromEntries(Object.entries(e.settings).sort()), scenes: e.scenes, ...Object.fromEntries(['cards', 'reviews', 'journeys', 'exams', 'writing', 'wallet', 'express'].map(n => [n, sort(e[n])])) }; };
const same = async (hub, ...ds) => { const want = await look(hub); for (const d of ds) { assert.deepEqual(await look(d.local), want); assert.equal((await d.local('sync')).waiting, 0); } return want; };
const words = app => app.content.items.filter(i => i.kind === 'vocab').map(i => i.id), points = async ask => (await ask('state')).wallet.points;

test('two devices study offline on the same day, and everything ends up on both', async t => {
  const hub = await open(t), a = await device(t, hub), b = await device(t, hub), w = words(hub.app); await a.join('combine'); await b.join('combine'); a.off = b.off = true;
  await a.study(w.slice(0, 12)); await b.study(w.slice(6, 18)); await a.local('scenes', { id: hub.app.content.spoken.talks[0].id, ending: 'done', day: dayOf(Date.now()) }); await b.local('scenes', { id: hub.app.content.spoken.talks[0].id, ending: 'done', day: dayOf(Date.now()) });
  const j = hub.app.content.journeys[0].id; await a.local('journeys', { id: j, score: 2, total: 5 }); await b.local('journeys', { id: j, score: 4, total: 5 }); await assert.rejects(a.sync(), e => e.lost); assert.ok((await a.local('sync')).waiting > 0);
  a.off = b.off = false; await a.sync(); await b.sync(); await a.sync(); const all = await same(a.there, a, b); assert.equal(all.reviews.length, 24, 'every answer'); assert.equal(all.cards.length, 18);
  const s = await a.local('state'); assert.equal(s.wallet.taps.length, 1, 'one day, once'); assert.equal(s.wallet.goals.length, 1, 'neither reached the goal alone, and both together did'); assert.deepEqual(s.journeys[j], { best: 4, total: 5, times: 2 }); assert.equal(Object.values(s.scenes)[0].done, 2); assert.equal(s.cards.find(c => c.item === w[7]).reps, 2);
});
test('sent twice, cut off before and after, and out of order: nothing is lost or counted twice', async t => {
  const hub = await open(t), a = await device(t, hub), b = await device(t, hub), w = words(hub.app), q = hub.app.content.spoken.talks[0].id; await a.join('combine'); await b.join('combine');
  // The server saves it, and the answer never arrives.
  await a.study(w.slice(0, 3)); await a.local('scenes', { id: q, ending: 'done', day: dayOf(Date.now()) }); a.cut = p => p === 'sync'; await assert.rejects(a.sync(), e => e.lost); assert.ok((await a.local('sync')).waiting > 0); assert.equal((await a.there('export')).reviews.length, 3); await a.sync(); let s = await same(a.there, a); assert.equal(s.reviews.length, 3); assert.equal(s.scenes[q].done, 1, 'not counted twice');
  // b's answers are older than a's, and arrive later.
  const old = Date.now() - 5 * DAY; b.off = true; await b.study([w[0]], { ts: old, rating: 1 }); await b.study([w[0]], { ts: old + 2 * DAY }); await a.study([w[0]]); await a.sync(); b.off = false; await b.sync(); await a.sync(); await same(a.there, a, b);
  const e = await a.there('export'), mine = e.reviews.filter(r => r.item === w[0]).sort((x, y) => x.ts - y.ts); assert.equal(mine.length, 4); let c = null; for (const r of mine) c = review(c, r.rating, r.ts, .9); const card = e.cards.find(x => x.item === w[0]); assert.deepEqual([card.s, card.reps, card.last], [c.s, c.reps, c.last], 'as if they had come in order'); assert.equal(mine[0].gap, null); assert.ok(Math.abs(mine[1].gap - 2) < .01);
  // Something saved here while the answer was on its way isn't undone by it.
  await b.study([w[9]]); await b.sync(); await a.study([w[1]]); const ask = a.ask; a.ask = async (p, body) => { const r = await ask(p, body); if (p === 'sync') { a.ask = ask; await a.study([w[2]], { id: 'meanwhile' }); } return r; }; await round(a.local, (...x) => a.ask(...x)); await a.sync(); await b.sync(); s = await same(a.there, a, b); assert.ok(s.reviews.some(r => r.includes('meanwhile')));
});
test('clocks that are wrong', async t => {
  const hub = await open(t), a = await device(t, hub), w = words(hub.app); await a.join('combine'); const now = Date.now(), { copy } = await a.there('join'), send = (o, events) => a.there('sync', { copy, now, events, pull: null, ...o }), ev = (id, at, ts = at) => ({ id, kind: 'reviews', at, zone: 0, body: { reviews: [{ id: 'r' + id, item: w[0], skill: 'recognise', rating: 3, ts }] } }), ts = async id => (await a.there('export')).reviews.find(r => r.id === 'r' + id)?.ts;
  await send({ now: now + 3 * DAY }, [ev('ahead-by-3', now + 3 * DAY - 3600000)]); assert.ok(Math.abs(await ts('ahead-by-3') - (now - 3600000)) < 5000, 'three days fast, and put right');
  await send({}, [ev('the-future', now + 9 * DAY)]); assert.ok(Math.abs(await ts('the-future') - now) < 5000); await send({}, [ev('long-ago', Date.parse('1999-01-01'))]); assert.ok(Math.abs(await ts('long-ago') - now) < 5000);
  const taps = (await a.there('state')).wallet.taps; assert.ok(taps.every(d => Math.abs(Date.parse(d + 'T12:00:00Z') - now) < 1.6 * DAY), taps.join());
  const r = await send({}, [{ id: 'bad' }, { id: 'unknown-kind', kind: 'teleport', at: now, zone: 0, body: {} }, ev('fine-one', now), { id: 'not-bought', kind: 'buy', at: now, zone: 0, body: { id: 'nope' } }]); assert.deepEqual(r.done, ['fine-one']); assert.deepEqual(r.refused.map(x => x.why), ['bad', 'unknown', 'bad']);
  for (const o of [{ events: 'x' }, { now: 'x' }, { copy: 5 }, { events: Array(501).fill(ev('many', now)) }, { pull: { since: -1, touched: [] } }, { pull: { since: 0, touched: [['a']] } }]) await assert.rejects(send(o, o.events || []), e => e.status === 400);
});
test('points spent twice while apart never go below nothing, and the newest setting wins', async t => {
  const hub = await open(t), a = await device(t, hub), b = await device(t, hub), w = words(hub.app); await a.study(w.slice(0, 90)); await a.join('combine'); await b.join('combine'); const had = await points(a.local); assert.equal(await points(b.local), had); const { SHOP } = await import('../client/shop.js'), things = SHOP.filter(x => x.price > had / 2 && x.price <= had && !x.days).slice(0, 2); assert.equal(things.length, 2);
  await a.local('buy', { id: things[0].id }); await b.local('buy', { id: things[1].id }); await a.local('settings', { theme: 'dark' }); await new Promise(r => setTimeout(r, 5)); await b.local('settings', { theme: 'light' }); await b.sync(); await a.sync(); await b.sync(); await same(a.there, a, b);
  const s = await a.local('state'); assert.equal(s.wallet.points, 0); for (const x of things) assert.ok(s.wallet.owned.includes(x.id)); assert.equal(s.settings.theme, 'light', 'chosen last, though it came first');
});
test('each choice of copy, its undo, and an old device that comes back afterwards', async t => {
  const hub = await open(t), a = await device(t, hub), b = await device(t, hub), w = words(hub.app), key = K('Cat'); await a.join('combine'); await b.join('combine'); await a.study(w.slice(0, 3)); await a.sync(); await b.sync(); const shared = await same(a.there, a, b);
  // This device's copy wins. b has something waiting from before, so it's asked first and nothing creeps back.
  await a.local('sync/link', { link: { auto: false } }); a.off = true; await a.study([w[5]]); await b.study([w[7]], { id: 'from-before' }); a.off = false; await assert.rejects(choose(a.local, a.ask, 'device', { key: K('wrong') }), e => [401, 403].includes(e.status)); await assert.rejects(choose(a.local, a.ask, 'device'), e => e.status === 403); assert.deepEqual(await look(a.there), shared, 'nothing changed');
  let { id } = await choose(a.local, a.ask, 'device', { key }); const mine = await same(a.there, a); assert.ok(mine.reviews.length === 4); let r = await b.sync(); assert.equal(r.apart, 'replaced'); assert.equal((await b.local('sync')).waiting, 1); assert.deepEqual(await look(a.there), mine, 'nothing crept back'); assert.deepEqual(await b.sync(), { changed: false }, 'still waiting for them to choose');
  await choose(b.local, b.ask, 'add'); let s = await same(a.there, b); assert.ok(s.reviews.some(x => x.includes('from-before'))); await a.sync(); await same(a.there, a, b);
  // And undone. The password is needed again.
  await assert.rejects(undo(a.local, a.ask, { id, how: 'device' }), e => e.status === 403); await undo(a.local, a.ask, { id, how: 'device', key }); assert.deepEqual((await look(a.there)).reviews, shared.reviews); assert.equal((await a.local('sync')).link.state, 'apart'); r = await b.sync(); assert.equal(r.told, 'replaced', 'nothing was waiting, so it follows'); await same(a.there, b); assert.ok((await b.local('sync')).kept.length);
  // The server's copy wins.
  const here = await look(a.local); ({ id } = await choose(a.local, a.ask, 'server')); await same(a.there, a, b); await undo(a.local, a.ask, { id, how: 'server' }); assert.deepEqual((await look(a.local)).reviews, here.reviews); assert.deepEqual(await a.sync(), { changed: false });
  // Both.
  ({ id } = await choose(a.local, a.ask, 'combine')); s = await same(a.there, a); assert.ok(s.reviews.length >= here.reviews.length); await undo(a.local, a.ask, { id, how: 'combine', key }); assert.deepEqual((await look(a.there)).reviews, shared.reviews); assert.deepEqual((await look(a.local)).reviews, here.reviews);
});
test('a server that went back to a backup asks, and a request cut off while choosing is safe to repeat', async t => {
  const hub = await open(t), a = await device(t, hub), w = words(hub.app); await a.join('combine'); await a.study(w.slice(0, 4)); await a.sync(); const { link } = await a.local('sync'); await a.local('sync/link', { link: { copy: link.copy.split('.')[0] + '.0000000000000000' } }); assert.equal((await a.sync()).apart, 'restored');
  await a.study([w[8]]); a.cut = p => p === 'join' && true; const id = 'same-try-1'; let n = 0; a.cut = (p, b) => p === 'join' && b && ++n; await assert.rejects(choose(a.local, a.ask, 'combine', { id }), e => e.lost); await choose(a.local, a.ask, 'combine', { id }); const s = await same(a.there, a); assert.equal(s.reviews.length, 5);
});
test('customized lessons reach the device, and the changes follow', async t => {
  const hub = await open(t), owner = await hub.who('Owner'), a = await device(t, hub); await a.join('combine'); assert.equal((await a.local('sync')).link.course, ''); await owner('admin/unlock', { key: K('Owner') });
  const f = 'vocab-n5.txt', l = await owner('admin/lesson?file=' + f), line = l.text.split('\n').find(x => x && !x.startsWith('#') && x.split('|').length > 3), p = line.split('|'), word = `v:${p[0]}:${p[1]}`; p[3] = 'changed by the owner'; await owner('admin/lesson', { file: f, text: l.text.replace(line, p.join('|')), hash: l.hash });
  const en = async () => (await a.local('content')).items.find(i => i.id === word).en, was = await en(); assert.equal((await a.sync()).lessons, true); assert.equal(await en(), 'changed by the owner'); assert.equal((await a.sync()).lessons, false); await a.study([word]); await a.sync(); await same(a.there, a); await a.local('sync/link', { link: null }); assert.equal(await en(), was, 'its own lessons again'); assert.equal((await a.local('export')).reviews.length, 1, 'progress stays');
});
test('a line the owner wrote is fetched once, then plays without a connection', async t => {
  let asked = 0; const engine = createServer((q, r) => { const u = q.url; if (u.startsWith('/synthesis')) asked++; r.setHeader('content-type', u.startsWith('/synthesis') ? 'audio/wav' : 'application/json'); r.end(u.startsWith('/speakers') ? JSON.stringify([{ name: 'x', speaker_uuid: 'x', styles: [{ name: 'ノーマル', id: 1 }] }]) : u.startsWith('/synthesis') ? 'RIFF-a-line' : '{"accent_phrases":[]}'); }); await new Promise(r => engine.listen(0, '127.0.0.1', r)); t.after(() => { engine.close(); engine.closeAllConnections(); });
  const hub = await open(t, false, { ttsUrl: `http://127.0.0.1:${engine.address().port}` }), a = await device(t, hub), said = () => fetch(a.at + '/api/tts?' + new URLSearchParams({ text: '猫が本を読みます。' }), { headers: { cookie: a.local.cookie } }); await a.join('combine'); assert.ok((await said()).status >= 400, 'its own lessons only need its own voice');
  await a.local('sync/link', { link: { using: 'their-lessons' } }); let r = await said(); assert.equal(r.status, 200); assert.equal(await r.text(), 'RIFF-a-line'); const n = asked; assert.ok(n >= 1); hub.app.server.closeAllConnections(); hub.app.server.close(); r = await said(); assert.equal(await r.text(), 'RIFF-a-line'); assert.equal(asked, n);
});
test('strangers, limits, and a deleted account', async t => {
  const hub = await open(t), a = await device(t, hub), other = await hub.who('Dog'); await a.join('combine'); await a.study(words(hub.app).slice(0, 2)); await a.sync(); const { copy } = await other('join'); assert.deepEqual((await other('sync', { copy, now: Date.now(), events: [], pull: { since: 0, touched: [['reviews', (await a.there('export')).reviews[0].id]] } })).rows.reviews, undefined, 'only their own');
  const stranger = await fetch(hub.at + '/api/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); assert.equal(stranger.status, 401); await assert.rejects(other('sync/out', {}), e => e.status === 404, 'only in the app'); let last; for (let i = 0; i < 62; i++) try { await other('sync', { copy, now: Date.now(), events: [], pull: null }); } catch (e) { last = e.status; } assert.equal(last, 429);
  hub.app.db.prepare("DELETE FROM users WHERE name='Cat'").run(); await assert.rejects(a.sync(), e => e.status === 401); assert.equal((await a.local('export')).reviews.length, 2, 'the device keeps its own'); assert.equal(hub.app.db.prepare('SELECT count(*) n FROM changes WHERE user NOT IN (SELECT id FROM users)').get().n, 0);
});
test('answers that come in late are put in their place', () => {
  const r = (id, ts, rating = 3) => ({ id, item: 'v', skill: 'recognise', rating, ts, gap: null, source: '' }), known = { s: 20, d: 5, last: 50 * DAY, due: 70 * DAY, reps: 1, lapses: 0, rating: 3 }, x = rework(known, [], [r('a', 40 * DAY, 1)], .9); assert.deepEqual([x.card.s, x.card.reps, x.card.lapses, x.card.last], [20, 2, 1, 50 * DAY], 'marked as known later, so its memory stays');
});
test('the examples every server must agree on', async () => {
  const { now, examples } = JSON.parse(readFileSync(new URL('syncing.json', import.meta.url), 'utf8')), sort = v => (Array.isArray(v) ? v.map(sort).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort().map(([k, x]) => [k, sort(x)])) : v);
  for (const x of examples) { const got = await runExample({ now, ...x }); assert.deepEqual(got.refused, x.refused, x.name); assert.deepEqual(sort(got.rows), sort(x.rows), x.name); }
});
test('a reset on the server empties every device, and nothing brings it back', async t => {
  const hub = await open(t), [a, b, c] = [await device(t, hub), await device(t, hub), await device(t, hub)], w = words(hub.app), key = K('Cat'); await a.study(w.slice(0, 20)); await a.join('combine'); await b.join('combine'); await c.join('combine'); await a.study([w[30]], { id: 'zebra-crossing' }); await a.sync(); await b.sync(); await c.sync(); await same(a.there, a, b, c);
  await choose(a.local, a.ask, 'server'); assert.ok((await a.local('sync')).kept.length, 'there\'s a backup to get rid of'); await c.study([w[40]], { id: 'not-sent-yet' }); await a.study([w[41]], { id: 'not-sent-either' });
  // What Settings does on the connected device: the server first, and then this device.
  assert.equal((await a.ask('erase', { what: 'reset', mode: 'self', key })).done, true); await follow(a.local, a.ask); const none = await same(a.there, a); assert.deepEqual([none.cards, none.reviews, none.wallet], [[], [], []]); assert.deepEqual((await a.local('sync')).kept, [], 'no old copies here');
  const { readdirSync } = await import('node:fs'), dir = a.app.db.prepare('PRAGMA database_list').get().file.replace(/[^/]+$/, ''); for (const f of readdirSync(dir).filter(f => /\.db/.test(f))) assert.ok(!readFileSync(join(dir, f)).includes('zebra-crossing'), f);
  // One with nothing waiting follows. One with something waiting asks, and sends nothing until then.
  assert.equal((await b.sync()).told, 'reset'); await same(a.there, a, b); assert.deepEqual((await b.local('sync')).kept, []); assert.equal((await c.sync()).apart, 'reset'); assert.deepEqual(await c.sync(), { changed: false }); await same(a.there, a, b); assert.equal(await points(a.there), 0);
  await choose(c.local, c.ask, 'server'); await same(a.there, a, b, c); await a.study([w[2]]); await a.sync(); await b.sync(); await c.sync(); assert.equal((await same(a.there, a, b, c)).reviews.length, 1, 'and it all works again');
});
const LOCKED = { salt: 'a'.repeat(32), key: K('pin'), recovery: K('code'), locks: ['server', 'restore', 'reset'], most: null }, pin = e => e.status === 423 && e.data.lock === 'server';
test('a device with parental controls keeps syncing, and follows a replacement and a reset', async t => {
  const hub = await open(t), [a, b] = [await device(t, hub), await device(t, hub)], w = words(hub.app), key = K('Cat'); await a.study(w.slice(0, 10)); await a.join('combine'); await b.join('combine'); await b.local('controls/on', LOCKED); await b.local('controls/close', {});
  await a.study([w[20]]); await a.sync(); await b.sync(); await same(a.there, a, b); await choose(a.local, a.ask, 'device', { key }); assert.equal((await b.sync()).told, 'replaced'); await same(a.there, a, b);
  await a.ask('erase', { what: 'reset', mode: 'self', key }); assert.equal((await b.sync()).told, 'reset'); await follow(a.local, a.ask); await same(a.there, a, b);
  for (const link of [null, { url: 'http://192.168.1.9:4649/' }, { user: 'Someone' }, { auto: false }]) await assert.rejects(b.local('sync/link', { link }), pin, JSON.stringify(link)); await assert.rejects(b.local('sync/take', { link: { url: 'http://192.168.1.9:4649/' }, pages: [] }), pin); await b.local('sync/link', { link: { cookie: b.there.cookie } });
});
test('a choice made while looking at something else changes nothing', async t => {
  const hub = await open(t), [a, b] = [await device(t, hub), await device(t, hub)], w = words(hub.app), key = K('Cat'); await a.study(w.slice(0, 10)); await a.join('combine'); await b.join('combine'); await b.study([w[30]]); const { copy: seen } = await b.ask('join'); await a.ask('erase', { what: 'reset', mode: 'self', key }); const mine = await look(b.local);
  for (const how of ['combine', 'device', 'server', 'add']) { await assert.rejects(choose(b.local, b.ask, how, { key, seen }), e => e.status === 409 && !!(e.data.changed || e.data.reset), how); assert.deepEqual(await look(b.local), mine, how); assert.equal((await b.there('state')).cards.length, 0, how); }
  const now = (await b.ask('join')).copy, id = 'one-choice-1'; let n = 0; b.cut = (p, x) => p === 'join' && x && ++n; await assert.rejects(choose(b.local, b.ask, 'device', { key, seen: now, id })); b.cut = null; await choose(b.local, b.ask, 'device', { key, seen: now, id }); assert.equal((await same(b.there, b)).cards.length, 11, 'the same try again still works');
});
test('deleting the account on the server leaves the device as it was, and it can be erased on its own', async t => {
  const hub = await open(t), first = await hub.who('Owner'), a = await device(t, hub), w = words(hub.app); await a.study(w.slice(0, 5)); await a.join('combine'); assert.ok(first);
  assert.ok((await a.ask('erase', { what: 'delete', mode: 'self', key: K('Cat') })).gone); await assert.rejects(a.sync(), e => e.status === 401); assert.equal((await a.local('state')).cards.length, 5); await a.local('sync/link', { link: null }); assert.equal((await a.local('sync')).link, null); assert.equal((await a.local('state')).cards.length, 5);
});
