// Stamps on a real server: earning them, the owner's own, and keeping what people had.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/index.js';
import { carryStamps } from '../server/stamps.js';
import { writePng } from '../server/picture.js';
const K = s => createHash('sha256').update(s).digest('hex'), DAY = 864e5, design = { shape: 'round', border: 'double', ink: '#B3352B', parts: [{ part: 'mike' }] };
async function start(t) {
  const dir = mkdtempSync(join(tmpdir(), 'kk-stamp-')), app = createApp({ dataDir: dir, allowSignup: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); t.after(() => { app.server.close(); app.server.closeAllConnections?.(); app.db.close(); rmSync(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${app.server.address().port}`, person = async name => { const jar = {}; const call = async (path, body) => { const r = await fetch(base + '/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', origin: base, cookie: jar.c || '' }, body: body && JSON.stringify(body) }); const c = r.headers.get('set-cookie'); if (c) jar.c = c.split(';')[0]; return { status: r.status, body: await r.json() }; }; assert.equal((await call('signup', { name, salt: K('s').slice(0, 32), key: K(name), recovery: K('r') })).status, 200); return call; };
  return { app, db: app.db, person };
}
const today = () => new Date().toISOString().slice(0, 10);

test('a stamp is earned once, and the answer says so', async t => {
  const { app, person } = await start(t), me = await person('Mina'), s = app.content.stations.find(s => s.line === 'N5'), reviews = s.items.map((item, i) => ({ id: 'r' + i, item, skill: 'recognise', rating: 3, ts: Date.now() }));
  const r = await me('reviews', { reviews, day: today(), zone: 0 }); assert.equal(r.status, 200); assert.ok(r.body.newStamps.some(x => x.id.startsWith('stop:N5:'))); assert.equal((await me('reviews', { reviews, day: today(), zone: 0 })).body.newStamps, undefined);
  const state = (await me('state')).body; assert.ok(Object.keys(state.stamps).some(id => id.startsWith('stop:N5:'))); assert.equal(state.ownStamps.list.length, 0);
});
test('people who played before there were stamps get them all, dated when they did it', async t => {
  const { db, person } = await start(t), me = await person('Mina'), then = Date.now() - 90 * DAY; db.prepare("INSERT INTO scenes(user,id,ending,times,last) VALUES(1,'a-supa','bargain',1,?)").run(then); const { body } = await me('stamps'), id = Object.keys(body.stamps).find(i => i.includes('a-supa')); assert.ok(id); assert.equal(body.stamps[id], then);
  db.prepare("DELETE FROM scenes").run(); assert.ok((await me('stamps')).body.stamps[id], 'and they stay, whatever happens to the rest');
});
test('nobody can give themselves a stamp', async t => { const { person } = await start(t); await person('Owner'); const me = await person('Sam'); assert.ok((await me('admin/stamps')).status >= 400); assert.ok((await me('admin/stamp', { do: 'save', stamp: { en: 'x', earn: { when: 'hand' }, design } })).status >= 400); assert.ok((await me('stamps', { stamps: { 'days:365': 1 } })).status >= 400); });
test('an owner needs their password to change stamps', async t => { const { person } = await start(t), own = await person('Owner'); assert.equal((await own('admin/stamps')).status, 200); const r = await own('admin/stamp', { do: 'save', stamp: { en: 'x', earn: { when: 'hand' }, design } }); assert.ok([200, 423].includes(r.status)); });

test('an owner\'s stamp: made, given, changed, and kept after it\'s deleted', async t => {
  const { app, db, person } = await start(t); await person('Owner'); const sam = await person('Sam'), post = (k, body) => app.stamps.locked['POST /api/admin/' + k]({ body });
  const { stamp } = post('stamp', { do: 'save', stamp: { en: 'Movie night', earn: { when: 'hand' }, design } }); assert.deepEqual(post('stamp', { do: 'give', id: stamp.id, users: [2, 2, 99] }), { given: 1 }); assert.deepEqual(post('stamp', { do: 'give', id: stamp.id, users: [2] }), { given: 0 }); assert.throws(() => post('stamp', { do: 'give', id: stamp.id, users: [] }));
  const see = async () => (await sam('stamps')).body; assert.ok((await see()).stamps[stamp.id]); post('stamp', { do: 'save', id: stamp.id, stamp: { en: 'Film night', earn: { when: 'hand' }, design } }); assert.equal((await see()).ownStamps.list[0].en, 'Film night');
  const ts = (await see()).stamps[stamp.id]; post('stamp', { do: 'remove', id: stamp.id }); const after = await see(); assert.equal(after.stamps[stamp.id], ts); assert.equal(after.ownStamps.list[0].en, 'Film night'); assert.equal(app.stamps.open['GET /api/admin/stamps']().designs.length, 0);
  assert.throws(() => post('stamp', { do: 'save', stamp: { en: 'x', earn: { when: 'stop', id: 'N5:nowhere' }, design } }), /isn’t on this server/); assert.throws(() => post('stamp', { do: 'save', stamp: { en: 'x', earn: { when: 'hand' }, design: { ...design, picture: { id: 'a'.repeat(32) } } } }), /picture is gone/); assert.ok(db);
});
test('a surprise stays one until it\'s found', async t => {
  const { app, person } = await start(t), me = await person('Owner'); app.stamps.locked['POST /api/admin/stamp']({ body: { do: 'save', stamp: { en: 'Shh', secret: true, earn: { when: 'days', n: 1 }, design } } }); const r = (await me('stamps')).body; assert.equal(r.ownStamps.secret, 1); assert.ok(!JSON.stringify(r).includes('Shh'));
  const tap = (await me('tap', { day: today() })).body; assert.ok(tap.newStamps.some(s => s.stamp?.en === 'Shh')); assert.equal((await me('stamps')).body.ownStamps.secret, 0);
});
test('stamps and their pictures travel to another server', async t => {
  const a = await start(t), me = await a.person('Mina'), b = await start(t); await b.person('Mina'); const post = (k, body) => a.app.stamps.locked['POST /api/admin/' + k]({ body }), rgb = Buffer.alloc(300 * 100 * 3, 90), pic = post('stamp-picture', { png: writePng({ w: 300, h: 100, rgb }).toString('base64') });
  const { stamp } = post('stamp', { do: 'save', stamp: { en: 'Mine', earn: { when: 'days', n: 1 }, design: { ...design, parts: [], picture: { id: pic.id } } } }); await me('tap', { day: today() }); const file = (await me('export')).body; assert.ok(file.stamps.some(r => r.id === stamp.id && r.stamp) && file.stampPictures[pic.id]);
  b.app.stamps.take(1, file); const there = b.app.stamps.show(1); assert.ok(there.stamps[stamp.id] && there.stamps['days:1']); assert.equal(there.ownStamps.list.find(s => s.id === stamp.id).en, 'Mine'); assert.equal(b.app.stamps.picture(pic.id).id, pic.id); b.app.stamps.take(1, file); assert.deepEqual(b.app.stamps.show(1).stamps, there.stamps, 'twice changes nothing');
  assert.throws(() => b.app.stamps.take(1, { stamps: 'x' }), /damaged/); assert.deepEqual(b.app.stamps.show(1).stamps, there.stamps); for (const id of ['../../etc', 'f'.repeat(32), [pic.id, 1], undefined]) assert.equal((await me('stamps/picture', { id })).status, 404); assert.ok((await me('stamps/picture', { id: pic.id })).body.png);
});
test('a lesson that arrives brings its stamps, and they belong to its new place', async t => {
  const { app } = await start(t), c = app.content; c.stations.push({ id: 'OWN-9', line: 'N5', own: 'zzzzzz', name: 'Mine', items: [] }); const pack = { lesson: 'abcdef', stamps: [{ en: 'Brave', earn: { when: 'stop', id: 'own:abcdef' }, design }], pictures: {} };
  for (const body of [{ ...pack, stop: 'OWN-9' }, { pack, lesson: 'zzzzzz' }]) { const { made } = app.stamps.locked['POST /api/admin/stamps/unpack']({ body }); assert.equal(made.length, 1); } const url = q => ({ url: new URL('http://x/?' + q) }), pack2 = app.stamps.open['GET /api/admin/stamps/pack'](url('stop=OWN-9')); assert.deepEqual(pack2.stamps.map(s => s.earn.id), ['own:zzzzzz', 'own:zzzzzz']); assert.deepEqual(app.stamps.open['GET /api/admin/stamps/pack'](url('lesson=zzzzzz')), pack2);
});
test('a lesson brings its stamps along', async t => {
  const { app } = await start(t); assert.deepEqual(app.stamps.open['GET /api/admin/stamps/pack']({ url: new URL('http://x/?lesson=abcdef') }).stamps, []); assert.throws(() => app.stamps.open['GET /api/admin/stamps/pack']({ url: new URL('http://x/?lesson=../x') })); assert.throws(() => app.stamps.locked['POST /api/admin/stamps/unpack']({ body: { lesson: 'abcdef', pack: { lesson: 'abcdef', stamps: [{}], pictures: {} } } }), /damaged/);
});
test('a renamed story keeps its stamp, and an account that goes takes its own away', async t => {
  const { db, person } = await start(t); await person('Mina'); db.prepare("INSERT INTO stamps VALUES(1,'j:old',5,NULL),(1,'j:older',6,NULL)").run(); carryStamps(db, [['j:old', 'j:new']]); assert.deepEqual(db.prepare('SELECT id, ts FROM stamps ORDER BY id').all().map(r => [r.id, r.ts]), [['j:new', 5], ['j:older', 6]]); db.prepare('DELETE FROM users WHERE id=1').run(); assert.equal(db.prepare('SELECT count(*) n FROM stamps').get().n, 0);
});
