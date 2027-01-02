// The whole way: a browser's requests, the app's side, the meeting point or a direct path, the server's side, and the real Kakueki server.
import { describe, it as test } from 'node:test'; import assert from 'node:assert/strict'; import { createServer } from 'node:http'; import { createHash, randomBytes } from 'node:crypto'; import { readdirSync, copyFileSync } from 'node:fs'; import { join } from 'node:path';
import { BIN, K, account, browser, kit, slow, sleep, until } from './kit.mjs';
if (!BIN) throw new Error('Build it first: cargo build --features meet');
const LINE = '/api/tts?voice=0&text=' + encodeURIComponent('猫です'), bytes = async r => Buffer.from(await r.arrayBuffer()), lost = p => assert.rejects(p, TypeError);
const review = (app, id, n = 0) => ({ reviews: [{ id, item: app.app.content.items[n].id, skill: 'recognise', rating: 3, ts: Date.now() }] });

// All at once: each has its own servers, ports and folders.
describe('remote access', { concurrency: 10 }, () => {

test('pages, the course, accounts, saved answers and the voice go through unchanged, straight from device to device', async t => {
  const k = kit(t), app = await k.kakueki(), m = await k.meet(), h = await k.home(app.at, m.url), a = await k.away(await k.join(h)); await a.state('direct'); const near = 'http://' + app.at;
  assert.equal((await a.post('signup', account('Aki'))).status, 200); const cookie = [...a.jar].filter(([n]) => !n.startsWith('kakueki_door')).map(c => c.join('=')).join('; ');
  const files = ['/', ...readdirSync(new URL('../../client', import.meta.url)).filter(f => /\.(js|css|html|webmanifest|svg)$/.test(f)).map(f => '/' + f)]; assert.ok(files.length > 50);
  for (const p of [...files, '/api/status', '/api/content', '/api/voices', '/strokes/hiragana.json', LINE, '/nothing.js', '/api/nothing']) {
    const [x, y] = await Promise.all([a.get(p), fetch(near + p, { headers: { cookie } })]); assert.equal(x.status, y.status, p); assert.ok((await bytes(x)).equals(await bytes(y)), p);
    for (const n of ['content-type', 'cache-control', 'content-security-policy', 'cross-origin-opener-policy', 'cross-origin-embedder-policy', 'etag']) assert.equal(x.headers.get(n), y.headers.get(n), `${p} ${n}`);
  }
  const part = await a.get(LINE, { headers: { range: 'bytes=3-9' } }); assert.deepEqual([part.status, part.headers.get('content-range'), await part.text()], [206, 'bytes 3-9/40000', 'mewmewm']);
  const e = (await a.get('/api/content')).headers.get('etag'); assert.equal((await a.get('/api/content', { headers: { 'if-none-match': e } })).status, 304);
  // A second device sees what the first one saved, and each has its own sign-in.
  const b = await k.away(await k.join(h, 'Tablet')); await b.state('direct'); assert.equal((await b.get('/api/state')).status, 401); const me = account('Aki'); assert.equal((await b.post('login', { name: me.name, key: me.key })).status, 200);
  const r = review(app, 'one'); assert.equal((await a.post('reviews', r)).status, 200); assert.ok(JSON.stringify(await (await b.get('/api/state')).json()).includes(r.reviews[0].item)); assert.equal((await b.post('reviews', r)).status, 200, 'sending it again is fine'); assert.equal(app.app.db.prepare('SELECT count(*) n FROM reviews').get().n, 1);
  const d = await h.ask('devices', 'devices'); assert.deepEqual(Object.values(d.devices).map(x => x.name).sort(), ['Phone', 'Tablet']); assert.deepEqual(Object.values(d.connected), ['direct', 'direct']);
  // Fifty at once, as a page does when it opens.
  const many = await Promise.all(Array.from({ length: 50 }, (_, i) => a.get('/' + ['app.js', 'style.css', 'core.js'][i % 3]))); assert.ok(many.every(x => x.status === 200)); await Promise.all(many.map(bytes));
});

test('a wrong key gets nothing, even with everything else copied from a real device', async t => {
  const k = kit(t), app = await k.kakueki(), m = await k.meet(), h = await k.home(app.at, m.url), real = await k.join(h); let asked = 0; app.app.server.on('request', () => asked++);
  await Promise.all([[], ['--only-meet']].map(async how => { const dir = k.temp(); copyFileSync(join(real, 'server.json'), join(dir, 'server.json')); const x = await k.away(dir, ...how); await Promise.all([lost(x.get('/')), lost(x.get('/api/status'))]); await sleep(1000); assert.ok(x.said.filter(s => s.state).every(s => s.state === 'removed'), 'the most it can learn is that it isn\'t wanted'); }));
  assert.equal(asked, 0, 'the server never heard of it'); assert.equal(Object.keys((await h.ask('devices', 'devices')).devices).length, 1);
});

test('removing a device cuts it off in the middle of a download, and it stays out', async t => {
  const k = kit(t); let sent = 0, stopped = false; const drip = createServer((q, r) => { r.writeHead(200, { 'content-type': 'audio/mpeg' }); const i = setInterval(() => { sent++; r.write(Buffer.alloc(1000)); }, 20); r.on('close', () => { clearInterval(i); stopped = true; }); }); await new Promise(r => drip.listen(0, '127.0.0.1', r)); k.ends.push(() => { drip.closeAllConnections(); drip.close(); });
  const m = await k.meet(), h = await k.home(`127.0.0.1:${drip.address().port}`, m.url), a = await k.away(await k.join(h)), b = await k.away(await k.join(h, 'Other')); await a.state('direct'); await b.state('direct'); const id = Object.entries((await h.ask('devices', 'devices')).devices).find(([, d]) => d.name === 'Phone')[0];
  const r = (await a.get('/song')).body.getReader(); await r.read(); const t0 = Date.now(); assert.equal((await h.ask('remove ' + id, 'removed')).removed, true); await assert.rejects(async () => { while (!(await r.read()).done); }); const took = Date.now() - t0; assert.ok(took < 2000, `${took} ms`); t.diagnostic(`cut off after ${took} ms`);
  await until(() => stopped, 3000, 'the server stopping'); await a.state('removed'); await lost(a.get('/')); const again = await k.away(a.dir); await lost(again.get('/')); assert.ok((await b.get('/song')).ok, 'the other device carries on');
});

test('the server restarts, and the app finds it again by itself', async t => {
  const k = kit(t), app = await k.kakueki(), m = await k.meet(); let h = await k.home(app.at, m.url); const a = await k.away(await k.join(h)); await a.state('direct'); assert.equal((await a.post('signup', account('Ren'))).status, 200);
  h.p.kill('SIGKILL'); await h.gone; const t0 = Date.now(); await lost(a.get('/api/state')); t.diagnostic(`a request fails after ${Date.now() - t0} ms, like being offline`);
  // A page has over a hundred files and a browser asks for six at a time. Only the first ones may wait, or opening the app offline would take minutes.
  await sleep(5000); const t2 = Date.now(); for (let i = 0; i < 20; i++) await Promise.all(Array.from({ length: 6 }, () => lost(a.get('/app.js')))); const all = Date.now() - t2; assert.ok(all < 2000, `${all} ms`); t.diagnostic(`120 more fail after ${all} ms`);
  h = await k.home(app.at, m.url, h.dir); const t1 = Date.now(); await until(() => a.get('/api/state').then(r => r.status === 200, () => false), 40000, 'coming back'); t.diagnostic(`back ${Date.now() - t1} ms after the server`);
  // The owner's switch: off means nothing is listening, and on means the same devices and the same key.
  assert.equal((await h.ask('off', 'off')).off, true); await lost(a.get('/')); assert.equal((await h.ask('on', 'on')).on, true); await until(() => a.get('/api/state').then(r => r.status === 200, () => false), 40000, 'coming back');
});

test('at home it works without the meeting point, and the switch for "only at home" never contacts it', async t => {
  const k = kit(t), app = await k.kakueki(), m = await k.meet(), line = await slow(new URL(m.url).port, { wait: 0, rate: 1e9 }); k.ends.push(line.close); const meet = `http://127.0.0.1:${line.port}`, h = await k.home(app.at, meet), dir = await k.join(h); const before = line.seen;
  const only = await k.away(dir, '--near'); await only.state('direct'); assert.equal((await only.get('/')).status, 200); assert.equal(line.seen, before, 'it was never contacted'); only.p.kill(); await only.gone;
  const a = await k.away(dir); await a.state('direct'); m.p.p.kill('SIGKILL'); line.quiet(true); await sleep(1500); assert.equal((await a.get('/')).status, 200, 'a direct connection outlives the meeting point'); a.p.kill(); await a.gone;
  const b = await k.away(dir); await b.state('direct'); assert.equal((await b.get('/')).status, 200, 'and at home a new one needs no help');
  const c = await k.away(dir, '--only-meet'); await lost(c.get('/'));
});

test('when no direct path is possible the meeting point carries it, but not the biggest files', async t => {
  const k = kit(t); const big = createServer((q, r) => { const n = q.url === '/big' ? 25e6 : 1e6; r.writeHead(200, { 'content-length': n }); r.end(Buffer.alloc(n, 'a')); }); await new Promise(r => big.listen(0, '127.0.0.1', r)); k.ends.push(() => { big.closeAllConnections(); big.close(); });
  const m = await k.meet(), line = await slow(new URL(m.url).port, { wait: 0, rate: 1e9 }); k.ends.push(line.close); const h = await k.home(`127.0.0.1:${big.address().port}`, `http://127.0.0.1:${line.port}`), dir = await k.join(h), a = await k.away(dir, '--only-meet'); await a.state('meet');
  const ok = await a.get('/fine'); assert.equal((await bytes(ok)).length, 1e6); const no = await a.get('/big'); assert.equal(no.status, 503); assert.match((await no.json()).error, /home Wi-Fi/); assert.ok(line.bytes > 1e6, 'it did go that way');
  const d = await k.away(dir); await d.state('direct'); assert.equal((await bytes(await d.get('/big'))).length, 25e6, 'straight to the device it is fine');
});

test('with no meeting point at all, an open port is enough, and the owner can see whether it works', async t => {
  const k = kit(t), app = await k.kakueki(); let h = await k.home(app.at); const dir = await k.join(h), port = h.said[0].at[0].split(':')[1], seen = async () => Object.values((await h.ask('devices', 'devices')).devices)[0].away;
  // From here on, both sides act as if they were far apart: no home address is used, and everyone calls from the internet.
  const stop = async p => { p.p.kill('SIGKILL'); await p.gone; }; await stop(h); h = await k.home(app.at, null, h.dir, '--far'); const a = await k.away(dir, '--far'); await lost(a.get('/')); assert.equal(await seen(), 0, 'it never worked, and the owner can be told'); await stop(a);
  // The address is a name that's looked up, as with a name for a home whose address changes. The device learns it while it's at home.
  const out = ['--out', `localhost:${port}`]; await stop(h); h = await k.home(app.at, null, h.dir, ...out); const b = await k.away(dir); await b.state('direct'); assert.equal(await seen(), 0, 'at home is not away'); await stop(b);
  await stop(h); h = await k.home(app.at, null, h.dir, '--far', ...out); const c = await k.away(dir, '--far'); await c.state('direct'); assert.equal((await c.post('signup', account('Nao'))).status, 200); assert.equal((await c.get('/api/state')).status, 200); assert.ok(await seen() > 0);
  const only = await k.away(dir, '--far', '--near'); await lost(only.get('/')); await stop(only);
  await stop(h); h = await k.home(app.at, null, h.dir, '--far', ...out); await until(() => c.get('/api/state').then(r => r.status === 200, () => false), 40000, 'coming back');
  assert.equal((await h.ask('remove ' + Object.keys((await h.ask('devices', 'devices')).devices)[0], 'removed')).removed, true); await c.state('removed'); await lost(c.get('/'));
});

test('a whole progress of 40 MB can be sent up, either way, and arrives exactly as it was', async t => {
  const k = kit(t), sum = b => createHash('sha256').update(b).digest('hex'), body = randomBytes(40e6), want = sum(body); const inbox = createServer((q, r) => { const h = createHash('sha256'); q.on('data', d => h.update(d)); q.on('end', () => r.end(h.digest('hex'))); }); await new Promise(r => inbox.listen(0, '127.0.0.1', r)); k.ends.push(() => { inbox.closeAllConnections(); inbox.close(); });
  const m = await k.meet(), h = await k.home(`127.0.0.1:${inbox.address().port}`, m.url), dir = await k.join(h);
  for (const [how, ...args] of [['meet', '--only-meet'], ['direct']]) { const a = await k.away(dir, ...args); await a.state(how); const t0 = Date.now(), r = await a.get('/api/join', { method: 'POST', body, wait: 80000 }); assert.equal(r.status, 200); assert.equal(await r.text(), want); t.diagnostic(`${how}: ${Date.now() - t0} ms`); a.p.kill(); await a.gone; }
});

test('a slow, distant line that drops for a while', async t => {
  const k = kit(t), app = await k.kakueki(), m = await k.meet(), line = await slow(new URL(m.url).port, { wait: 75, rate: 64000 }); k.ends.push(line.close);
  // Both sides reach the meeting point through the bad line: 64 KB a second, and 150 ms each way from one to the other.
  const h = await k.home(app.at, `http://127.0.0.1:${line.port}`), a = await k.away(await k.join(h), '--only-meet'); await a.state('meet');
  const time = async f => { const t0 = Date.now(), v = await f(); return [v, Date.now() - t0]; }; const [r, first] = await time(() => a.post('signup', account('Sora'))); assert.equal(r.status, 200); const [v, voice] = await time(async () => bytes(await a.get(LINE))); assert.equal(v.length, 40000); t.diagnostic(`an account ${first} ms, a 40 KB line of voice ${voice} ms`); assert.ok(line.bytes > 40000, 'it went through the bad line');
  line.quiet(true); const sent = review(app, 'kept'); await assert.rejects(a.get('/api/state', { wait: 25000 })); line.quiet(false); const t0 = Date.now(); await until(() => a.post('reviews', sent).then(x => x.status === 200, () => false), 60000, 'sending the answer'); t.diagnostic(`an answer is saved ${Date.now() - t0} ms after the line comes back`); assert.equal(app.app.db.prepare("SELECT count(*) n FROM reviews WHERE id='kept'").get().n, 1);
});

test('the door on the device opens only for the app itself, and sign-in limits still count', async t => {
  const k = kit(t), app = await k.kakueki(), m = await k.meet(), h = await k.home(app.at, m.url), a = await k.away(await k.join(h)); await a.state('direct'); const seen = []; app.app.server.on('request', q => seen.push(q.headers));
  assert.equal((await fetch(a.at + '/')).status, 403); assert.equal((await fetch(a.at + '/kakueki-open/' + '0'.repeat(64), { redirect: 'manual' })).status, 403); assert.equal((await a.get('/', { headers: { cookie: 'kakueki_door_1=x' } })).status, 403);
  const { request } = await import('node:http'), code = await new Promise((ok, no) => { const u = new URL(a.open); request({ host: '127.0.0.1', port: u.port, path: u.pathname, headers: { host: 'evil.example' } }, r => { r.resume(); ok(r.statusCode); }).on('error', no).end(); }); assert.equal(code, 421); assert.equal(seen.length, 0);
  await a.get('/', { headers: { 'x-kakueki-device': 'the owner', 'x-forwarded-for': '1.2.3.4' } }).catch(() => {}); const o = await browser(a.open); await o.get('/', { headers: { 'x-kakueki-device': 'the owner', 'x-forwarded-for': '1.2.3.4' } });
  const last = seen.at(-1), id = Object.keys((await h.ask('devices', 'devices')).devices)[0]; assert.equal(last['x-kakueki-device'], id); assert.equal(last['x-forwarded-for'], undefined); assert.ok(!/kakueki_door/.test(last.cookie || ''));
  assert.equal((await a.post('signup', account('Mei'))).status, 200); const tries = []; for (let i = 0; i < 11; i++) tries.push((await a.post('login', { name: 'Mei', key: K('wrong' + i) })).status); assert.deepEqual(tries, [...Array(10).fill(401), 429]);
});

});
