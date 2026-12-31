import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash, pbkdf2Sync } from 'node:crypto'; import { spawnSync } from 'node:child_process'; import { mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { createApp } from '../server/index.js'; import { passwordKey, slowKey, codeKey, newCode, weakness, ROUNDS } from '../client/secret.js'; import { keyOfCode, makeCode } from '../server/accounts.js';
const K = s => createHash('sha256').update(s).digest('hex'), as = (name, pw, r = 'r' + pw) => ({ name, salt: K('s' + pw).slice(0, 32), key: K(pw), recovery: K(r) });
async function open(t) {
  const dir = mkdtempSync(join(tmpdir(), 'kk-acc-')), app = createApp({ dataDir: dir, allowSignup: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); t.after(() => { app.server.close(); app.server.closeAllConnections(); try { app.db.close(); } catch {} rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); });
  const at = `http://127.0.0.1:${app.server.address().port}/api/`, who = () => { let cookie = ''; return async (path, body) => { const r = await fetch(at + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body) }), c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; return { status: r.status, ...(await r.json().catch(() => ({}))) }; }; };
  return { app, dir, who };
}
test('the password key matches standard PBKDF2, with and without the browser\'s own', async () => {
  const salt = Buffer.from('00112233445566778899aabbccddeeff', 'hex'), e = s => new TextEncoder().encode(s);
  for (const [pw, n] of [['four plain words here', 1], ['各駅停車のねこ', 7], ['x'.repeat(64), 50], ['y'.repeat(150), 1000]]) assert.equal(Buffer.from(await slowKey(e(pw), salt, n)).toString('hex'), pbkdf2Sync(pw, salt, n, 32, 'sha256').toString('hex'), `${pw.length} letters, ${n} rounds`);
  assert.equal(await passwordKey('four plain words here', salt.toString('hex')), pbkdf2Sync('four plain words here', salt, ROUNDS, 32, 'sha256').toString('hex')); assert.ok(ROUNDS >= 600000);
  assert.equal(await passwordKey('が', '00'.repeat(16)), await passwordKey('か\u3099', '00'.repeat(16)), 'the same word typed two ways');
});
test('codes match on both sides, however they\'re typed, and never repeat', async () => {
  const c = makeCode(); assert.match(c, /^([A-HJKMNP-Z2-9]{5}-){3}[A-HJKMNP-Z2-9]{5}$/); assert.equal(await codeKey(` ${c.toLowerCase().replaceAll('-', ' ')} `), await keyOfCode(c)); assert.equal(new Set(Array.from({ length: 500 }, newCode)).size, 500);
});
test('weak passwords are caught on the device', () => { for (const p of ['short', 'password123', 'aaaaaaaaaaaa', '1234567890', 'Kakueki2026!', 'marigold12']) assert.ok(weakness(p, 'Marigold'), p); for (const p of ['teapot lantern river', '各駅停車のねこだいすき', 'xK9#mvQ2pL']) assert.equal(weakness(p, 'Marigold'), null, p); });
test('the server refuses a real password and stores nothing it could sign in with', async t => {
  const { who, app } = await open(t), a = who(); assert.equal((await a('signup', { ...as('A', 'one'), password: 'typed in full' })).status, 400); assert.equal((await a('signup', { name: 'A', password: 'typed in full' })).status, 400); assert.equal((await a('signup', { ...as('A', 'one'), key: 'short' })).status, 400);
  assert.equal((await a('signup', as('A', 'one'))).status, 200); const row = JSON.stringify(app.db.prepare('SELECT * FROM users').all()); assert.ok(!row.includes(K('one')) && !row.includes(K('rone')));
  const stored = app.db.prepare('SELECT pass, recovery FROM users').get(); assert.equal((await who()('login', { name: 'A', key: stored.pass.split(':')[1] })).status, 401); assert.equal((await who()('recover', { ...as('A', 'two'), code: stored.recovery })).status, 401);
});
test('sign-in gives nothing away about who has an account', async t => {
  const { who } = await open(t), a = who(); await a('signup', as('Real', 'one')); const b = who(), x = await b('salt', { name: 'Nobody' }); assert.match(x.salt, /^[0-9a-f]{32}$/); assert.deepEqual(await b('salt', { name: 'nobody' }), x); assert.notDeepEqual(await b('salt', { name: 'Nobody2' }), x); assert.equal((await b('salt', { name: 'real' })).salt, as('Real', 'one').salt);
  const p = await b('login', as('Real', 'bad')), q = await b('login', as('Nobody', 'bad')); assert.deepEqual(p, q); assert.deepEqual(await b('recover', { ...as('Real', 'x'), code: K('no') }), await b('recover', { ...as('Nobody', 'x'), code: K('no') }));
});
test('guessing is slowed down, even when many tries arrive together', async t => {
  const { who } = await open(t); await who()('signup', as('A', 'one')); const all = await Promise.all(Array.from({ length: 16 }, (_, i) => who()('login', as('A', 'guess' + i)))); assert.equal(all.filter(r => r.status === 401).length, 10); assert.equal(all.filter(r => r.status === 429).length, 6);
});
test('a recovery code works once, replaces the password, and signs out everyone else', async t => {
  const { who } = await open(t), a = who(), b = who(); await a('signup', as('A', 'one')); assert.equal((await b('recover', { ...as('A', 'two'), code: K('rone') })).status, 200); assert.equal((await a('state')).status, 401); assert.equal((await b('state')).status, 200);
  assert.equal((await a('login', as('A', 'one'))).status, 401); assert.equal((await a('login', as('A', 'two'))).status, 200); assert.equal((await who()('recover', { ...as('A', 'three'), code: K('rone') })).status, 401);
  const both = await Promise.all([who()('recover', { ...as('A', 'x1'), code: K('rtwo') }), who()('recover', { ...as('A', 'x2'), code: K('rtwo') })]); assert.deepEqual(both.map(r => r.status).sort(), [200, 401], 'two at once: one wins');
});
test('changing a password or recovery code needs the current password', async t => {
  const { who } = await open(t), a = who(), b = who(); await a('signup', as('A', 'one')); await b('login', as('A', 'one')); const next = { salt: K('n').slice(0, 32), next: K('new') };
  assert.equal((await a('password', { key: K('bad'), ...next })).status, 403); assert.equal((await a('password', { key: K('one'), ...next })).status, 200); assert.equal((await a('state')).status, 200, 'this device stays'); assert.equal((await b('state')).status, 401, 'others go');
  assert.equal((await a('recovery-code', { key: K('one'), recovery: K('r2') })).status, 403); assert.equal((await a('recovery-code', { key: K('new'), recovery: K('r2') })).status, 200); assert.equal((await who()('recover', { ...as('A', 'z'), code: K('rone') })).status, 401); assert.equal((await who()('recover', { ...as('A', 'z'), code: K('r2') })).status, 200);
});
test('reset codes run out, and the owner can make one from the server computer', async t => {
  const { who, app, dir } = await open(t); await who()('signup', as('A', 'one')); const r = spawnSync(process.execPath, ['scripts/reset-code.js', 'a'], { env: { ...process.env, DATA_DIR: dir }, encoding: 'utf8' }), code = /: ([A-Z0-9-]{23})/.exec(r.stdout)?.[1]; assert.ok(code, r.stderr);
  const until = app.db.prepare('SELECT reset_until u FROM users').get().u; app.db.exec('UPDATE users SET reset_until=1'); assert.equal((await who()('recover', { ...as('A', 'two'), code: await codeKey(code) })).status, 401); app.db.prepare('UPDATE users SET reset_until=?').run(until); assert.equal((await who()('recover', { ...as('A', 'two'), code: await codeKey(code) })).status, 200);
  assert.equal(spawnSync(process.execPath, ['scripts/reset-code.js', 'Nobody'], { env: { ...process.env, DATA_DIR: dir } }).status, 1);
});
