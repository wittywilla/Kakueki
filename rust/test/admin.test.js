// The owner's page: the same requests to Node and to Rust, then backups and restores, with stops at every step, other requests running, and damaged files.
// node --test rust/test/admin.test.js   (build first: node rust/tools/course.mjs && cargo build --example serve)
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ask, exe, hex, key, node, pair, root, rust, same, tmp } from './pair.mjs';
import { keyOfCode } from '../../server/accounts.js';

const salt = hex(16), person = (name, pw) => ({ name, salt, key: key(pw, salt), recovery: key(pw + ' code', salt) }), OWNER = person('Owner', 'four quiet trains'), GUEST = person('Guest', 'five loud buses');
const kids = new Set(); after(() => { for (const k of kids) k.kill('SIGKILL'); });
const freePort = () => new Promise(r => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });
// Either server as a program of its own, so it can stop itself or be stopped. ended: resolves to its exit code or signal.
async function run(kind, data, env = {}) {
  const port = await freePort(), kid = spawn(...(kind === 'rust' ? [exe, [root, data, String(port)]] : [process.execPath, [join(root, 'server/index.js')]]), { env: { ...process.env, KAKUEKI_RESTARTS: '1', KAKUEKI_DESKTOP: '1', VOICE_ENGINES: '0', DATA_DIR: data, PORT: String(port), ...env }, stdio: ['ignore', 'pipe', 'pipe'] }); kids.add(kid);
  let said = ''; const ended = new Promise(r => kid.on('exit', (c, s) => { kids.delete(kid); r(c ?? s); })); kid.stderr.on('data', d => { said += d; });
  await new Promise((ok, no) => { kid.stdout.on('data', d => { said += d; if (/Kakueki is running/.test(said)) ok(); }); ended.then(c => no(new Error(`${kind} stopped (${c}): ${said}`))); });
  return { url: `http://127.0.0.1:${port}`, ended, said: () => said, stop: () => { kid.kill('SIGKILL'); return ended; } };
}
const good = async (...a) => { const r = await ask(...a); assert.equal(r.status, 200, `${a[1]} ${a[2]}: ${r.raw}`); return r.json; };
const signIn = async (s, who = OWNER) => { const o = { url: s.url }; await good(o, 'POST', '/api/login', { name: who.name, key: who.key }); return o; }, unlock = s => good(s, 'POST', '/api/admin/unlock', { key: OWNER.key }), owner = async s => { const o = await signIn(s); await unlock(o); return o; };
const look = (file, sql, ...a) => { const db = new DatabaseSync(file); try { return db.prepare(sql).all(...a).map(r => ({ ...r })); } finally { db.close(); } }, change = (file, sql) => { const db = new DatabaseSync(file); db.exec(sql); db.close(); };
const names = d => look(join(d, 'kakueki.db'), 'SELECT name FROM users ORDER BY id').map(u => u.name).join(), whole = d => assert.equal(look(join(d, 'kakueki.db'), 'PRAGMA integrity_check')[0].integrity_check, 'ok'), saved = d => readdirSync(join(d, 'backups')).sort();
// Nothing left over from a restore.
const clean = d => { assert.deepEqual(readdirSync(d).filter(f => /^restore|\.new$/.test(f)), []); assert.deepEqual(saved(d).filter(f => !/^[\w-]+\.db$/.test(f)), []); };

// A folder with an owner and a guest, and a backup from before the guest was called Changed.
const base = join(tmp, 'base'); let backup;
{
  const s = await run('rust', base), o = { url: s.url }; await good(o, 'POST', '/api/signup', OWNER); await unlock(o); await good(o, 'POST', '/api/admin/settings', { signup: true, autoBackup: false }); await good({ url: s.url }, 'POST', '/api/signup', GUEST);
  backup = (await good(o, 'POST', '/api/admin/backup', { do: 'make' })).name; assert.match(backup, /^manual-\d{4}(-\d\d){5}-[a-z0-9]{3}\.db$/); await s.stop(); change(join(base, 'kakueki.db'), "UPDATE users SET name='Changed' WHERE id=2");
}
const parts = [], part = (...a) => parts.push(a); // these have folders of their own, so they run side by side
const copy = name => { const d = join(tmp, name); cpSync(base, d, { recursive: true }); return d; };

part('the two servers give the same answers to everyone', async t => {
  const n = await node(join(tmp, 'n')), r = await rust(join(tmp, 'r')), me = pair(n, r), out = pair({ url: n.url }, { url: r.url }), gn = { url: n.url }, gr = { url: r.url }, guest = pair(gn, gr), K = '/api/admin';
  const GETS = ['', '/nearby', '/voice', '/lesson?file=vocab-n5.txt', '/reports', '/issue?id=1', '/backup?name=x.db', '/log', '/nothing'], POSTS = ['/get-listening', '/get-extra', '/get-voice', '/report', '/check-update', '/unlock', '/settings', '/lesson', '/install-update', '/go-back', '/restart', '/backup', '/user', '/nothing', ''];
  const all = async (who, want) => { for (const p of GETS) { const a = await who('GET', K + p); assert.equal(a.status, /log|nothing/.test(p) && want !== 401 ? 404 : want, p); } for (const p of POSTS) for (const [b, h] of [[{}], ['not json'], [{}, { 'content-type': 'text/plain' }], [{ do: 'remove', id: 1, name: '../kakueki.db', key: GUEST.key }]]) { const a = await who('POST', K + p, b, h); assert.equal(a.status, (p === '' || /nothing/.test(p)) && want !== 401 ? 404 : want, p); } for (const m of ['DELETE', 'HEAD', 'PUT']) await who(m, K); };
  // What's the same for both, and what each has of its own.
  const overview = async () => { const [a, b] = [await good(n, 'GET', K), await good(r, 'GET', K)], tidy = ({ started, node, log, lessons, net, free, backups, ...d }) => { assert.ok(Math.abs(started - Date.now()) < 120000 && free > 1e6 && Array.isArray(log) && Array.isArray(lessons) && net.port !== undefined); return { ...d, users: d.users.map(({ created, ...u }) => u), backups: backups.map(b => [b.name.replace(/-\d{4}.*/, ''), b.ts > Date.now() - 120000, b.bytes > 50000]) }; }; a.look ??= b.look; assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort()); same(tidy(a), tidy(b)); return b; };
  await me('POST', '/api/signup', OWNER);
  await t.test('signed out', () => all(out, 401));
  await t.test('unlocking', async () => { assert.equal((await me('POST', K + '/settings', { signup: true })).status, 423); assert.equal((await me('GET', K + '/backup?name=x.db')).status, 423); for (const b of [{}, { key: 'short' }, { key: hex(32) }, { key: OWNER.key, password: 'old' }]) await me('POST', K + '/unlock', b); assert.equal((await overview()).unlocked, false); await me('POST', K + '/unlock', { key: OWNER.key }); assert.equal((await overview()).unlocked, true); const [a, b] = [await signIn(n), await signIn(r)]; assert.equal((await pair(a, b)('POST', K + '/settings', {})).status, 423, 'only this device is unlocked'); });
  await t.test('settings, and letting people join', async () => {
    assert.equal((await out('POST', '/api/signup', GUEST)).status, 403); for (const b of [{ signup: true, channel: 'nonsense' }, { channel: 'beta', home: 'yes', autoBackup: false }, { signup: 1 }, [], { extra: 1 }]) { await me('POST', K + '/settings', b); await overview(); assert.deepEqual(JSON.parse(readFileSync(join(tmp, 'r/server.json'))), JSON.parse(readFileSync(join(tmp, 'n/server.json')))); } assert.equal(readFileSync(join(tmp, 'r/server.json'), 'utf8'), readFileSync(join(tmp, 'n/server.json'), 'utf8'));
    await guest('POST', '/api/signup', GUEST); await out('GET', '/api/status'); await me('POST', K + '/settings', { signup: false }); await pair({ url: n.url }, { url: r.url })('POST', '/api/signup', person('Third', 'x'));
  });
  await t.test('someone who isn\'t the owner', () => all(guest, 403));
  await t.test('reports', async () => {
    await out('POST', '/api/report', { text: 'hello there' }); const logs = '/Users/real-name/x /home/real/y C:\\Users\\Real Name\\z at 127.0.0.1 and 192.168.1.20:4649, me.too+x@mail.example.com ' + 'aB'.repeat(20) + ' 1.2.3 12:30:05 ' + process.env.HOME + '/data';
    for (const b of [{}, { text: 'hi' }, { text: '  hi  ' }, { text: null }, { kind: 'problem', text: ' The map is blank\nfrom 10.0.0.7 ', logs }, { kind: 'nonsense', text: '日本語の😀' }, { kind: 'idea', text: 'x'.repeat(5000), logs: 'y'.repeat(9000) }, { text: 12345678, logs: 5 }]) await guest('POST', '/api/report', b);
    const { reports } = (await me('GET', K + '/reports')).json; assert.equal(reports.length, 4); assert.ok(!/real|Real|192|example/.test(JSON.stringify(reports[3].logs))); assert.equal(reports[2].name, 'Guest');
    for (const id of [1, 2, 3, 99, 'x', '']) { const [a, b] = [await ask(n, 'GET', K + '/issue?id=' + id), await ask(r, 'GET', K + '/issue?id=' + id)]; assert.equal(a.status, b.status); if (a.status === 200) { const { version, server, ...x } = b.json; assert.match(version, /^Kakueki \S+, \w+ \w+, Rust server$/); assert.ok(!JSON.stringify(b.json).includes('Guest')); delete a.json.version; delete a.json.server; assert.deepEqual(x, a.json); } else assert.deepEqual(a.json, b.json); } await me('GET', K + '/issue');
    for (const b of [{ id: 1, done: true }, { id: '2', done: 1 }, { id: 1, done: false }, { id: 3, remove: true }, { id: 3 }, {}, { id: 1.5 }]) { await me('POST', K + '/report', b); await me('GET', K + '/reports'); } await overview();
    for (let i = 0; i < 18; i++) await guest('POST', '/api/report', { text: 'Again and again' }); assert.equal((await guest('POST', '/api/report', { text: 'Again and again' })).status, 429);
  });
  await t.test('a one-time code', async () => {
    for (const b of [{}, { id: 99 }, { id: 1 }, { id: 'x' }, { id: 1, do: 'remove' }, { id: 99, do: 'remove' }]) await me('POST', K + '/user', b);
    const codes = []; for (const s of [n, r]) { await good(s, 'POST', K + '/user', { id: 2, do: 'reset' }); codes.push((await good(s, 'POST', K + '/user', { id: '2', do: 'reset' })).code); } for (const c of codes) assert.match(c, /^([A-HJ-NP-Z2-9]{5}-){3}[A-HJ-NP-Z2-9]{5}$/); const until = look(join(tmp, 'r/kakueki.db'), 'SELECT reset, reset_until FROM users WHERE id=2')[0]; assert.ok(Math.abs(until.reset_until - Date.now() - 864e5) < 20000); assert.match(until.reset, /^[0-9a-f]{64}$/);
    assert.equal((await guest('GET', '/api/state')).status, 200, 'nothing changes until it\'s used'); const use = async (s, c) => ask({ url: s.url }, 'POST', '/api/recover', { ...person('Guest', 'six slow trams'), code: await keyOfCode(c) });
    for (const [s, c] of [[n, codes[0]], [r, codes[1]]]) { assert.equal((await use(s, c)).status, 200); assert.equal((await use(s, c)).status, 401, 'works once'); } assert.equal((await guest('GET', '/api/state')).status, 401, 'signed out elsewhere'); await guest('POST', '/api/login', { name: 'Guest', key: GUEST.key }); await guest('POST', '/api/login', { name: 'Guest', key: person('Guest', 'six slow trams').key });
  });
  await t.test('backups, and removing someone', async () => {
    for (const s of [n, r]) { const { name } = await good(s, 'POST', K + '/backup', { do: 'make' }), a = await ask(s, 'GET', K + '/backup?name=' + name); assert.equal(a.status, 200); assert.equal(a.headers['content-disposition'], `attachment; filename="kakueki-${name}"`); assert.equal(a.headers['cache-control'], 'no-store'); assert.equal(a.headers['content-type'], 'application/octet-stream'); assert.equal(+a.headers['content-length'], a.raw.length); assert.ok(a.raw.equals(readFileSync(join(tmp, s === n ? 'n' : 'r', 'backups', name)))); }
    for (const b of (await overview()).backups) { await good(r, 'POST', K + '/backup', { do: 'remove', name: b.name }); assert.equal((await ask(r, 'POST', K + '/backup', { do: 'remove', name: b.name })).status, 404); } for (const b of (await good(n, 'GET', K)).backups) await good(n, 'POST', K + '/backup', { do: 'remove', name: b.name }); assert.equal((await overview()).backups.length, 0);
    for (const name of ['../kakueki.db', '..%2Fkakueki.db', '%2e%2e/kakueki.db', '', 'x.db', '/etc/hosts', '..\\kakueki.db', 'x.db%00', '.db', 'server.json']) { await me('GET', K + '/backup?name=' + name); await me('POST', K + '/backup', { do: 'remove', name: decodeURIComponent(name) }); } await me('GET', K + '/backup'); await me('POST', K + '/backup', { do: 'remove' });
    await me('POST', K + '/restart', {}); await me('POST', K + '/user', { id: 2, do: 'remove' }); const d = await overview(); assert.equal(d.users.length, 1); assert.match(d.backups[0].name, /^before-removal-/); assert.equal((await guest('GET', '/api/state')).status, 401); for (const d of ['n', 'r']) for (const q of ['sessions', 'reports']) assert.equal(look(join(tmp, d, 'kakueki.db'), `SELECT count(*) n FROM ${q} WHERE user=2`)[0].n, 0);
  });
  await t.test('guessing the password gets slow', async () => { let a; for (let i = 0; i < 9; i++) a = await me('POST', K + '/unlock', { key: hex(32) }); assert.equal(a.status, 429); });
  t.diagnostic(`${me.count + out.count + guest.count} requests answered alike`); await n.stop(); await r.stop();
});

part('each server restores a backup from the other', { concurrency: true }, async t => {
  for (const [maker, taker] of [['node', 'rust'], ['rust', 'node']]) await t.test(`${maker}'s, in ${taker}`, async () => {
    const from = copy('from-' + maker), to = join(tmp, 'to-' + taker), m = await run(maker, from), { name } = await good(await owner(m), 'POST', '/api/admin/backup', { do: 'make' }); await m.stop();
    let s = await run(taker, to); const o = { url: s.url }; await good(o, 'POST', '/api/signup', person('Someone else', 'z')); mkdirSync(join(to, 'backups'), { recursive: true }); cpSync(join(from, 'backups', name), join(to, 'backups', name));
    await good(o, 'POST', '/api/admin/unlock', { key: person('', 'z').key }); await good(o, 'POST', '/api/admin/backup', { do: 'restore', name }); if (taker === 'node') { assert.equal(await s.ended, 75); s = await run(taker, to); o.url = s.url; }
    const back = await owner(s), d = await good(back, 'GET', '/api/admin'); assert.deepEqual(d.users.map(u => u.name), ['Owner', 'Changed']); assert.ok(d.backups.some(b => b.name.startsWith('before-restore-'))); assert.equal((await ask(o, 'GET', '/api/state')).status, 401);
    await s.stop(); whole(to); clean(to); const kept = saved(to).find(f => f.startsWith('before-restore-')); assert.deepEqual(look(join(to, 'backups', kept), 'SELECT name FROM users'), [{ name: 'Someone else' }]); const other = await run(maker, to); await owner(other); await other.stop();
  });
});

part('a restore that\'s stopped leaves everything as it was, or finishes at the next start', { concurrency: 2 }, async t => {
  const before = ['copied', 'checked', 'ready', 'backup-written', 'kept'], after = ['decided', 'closed', '-wal', '-shm', '-journal', 'swapped'];
  for (const at of [...before, ...after]) for (const next of after.includes(at) ? ['rust', 'node'] : ['rust']) t.test(`stopped at ${at}, started again by ${next}`, async () => {
    const d = copy(`stop-${at}-${next}`), s = await run('rust', d, { KAKUEKI_STOP_AT: at }), o = await owner(s); await assert.rejects(ask(o, 'POST', '/api/admin/backup', { do: 'restore', name: backup })); assert.match(String(await s.ended), /SIGABRT|3|134/); assert.match(s.said(), new RegExp('Stopped at ' + at));
    const again = await run(next, d), a = await owner(again); assert.deepEqual((await good(a, 'GET', '/api/admin')).users.map(u => u.name), ['Owner', before.includes(at) ? 'Changed' : 'Guest']); await again.stop(); whole(d); if (next === 'node') { assert.deepEqual(readdirSync(join(d, 'restore-try')), []); rmSync(join(d, 'restore-try'), { recursive: true }); } clean(d); assert.equal(saved(d).some(f => f.startsWith('before-restore-')), [...after, 'kept'].includes(at)); if (after.includes(at)) assert.deepEqual(look(join(d, 'backups', saved(d).find(f => f.startsWith('before-restore-'))), 'SELECT name FROM users WHERE id=2'), [{ name: 'Changed' }]);
  });
});
part('and the same when it\'s killed at any moment', { concurrency: 2 }, async t => {
  const big = copy('big'), db = new DatabaseSync(join(big, 'backups', backup)); db.exec("BEGIN; WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<120000) INSERT INTO reviews SELECT 'id'||i, 2, 'v:x', 'recognise', 3, i, NULL, 'lesson' FROM n; COMMIT"); db.close(); let old = 0, done = 0;
  for (let i = 0; i < 15; i++) t.test('kill ' + i, async () => { const d = join(tmp, 'kill-' + i); cpSync(big, d, { recursive: true }); const s = await run('rust', d), o = await owner(s), asked = ask(o, 'POST', '/api/admin/backup', { do: 'restore', name: backup }).catch(() => {}); await new Promise(r => setTimeout(r, i * 45)); await s.stop(); await asked; const a = await run('rust', d); await a.stop(); whole(d); clean(d); const n = look(join(d, 'kakueki.db'), 'SELECT count(*) n FROM reviews')[0].n; if (names(d) === 'Owner,Guest') { assert.equal(n, 120000); done++; } else { assert.equal(names(d), 'Owner,Changed'); assert.equal(n, 0); old++; } });
  t.after(() => t.diagnostic(`${old} as they were, ${done} restored`));
});

part('restoring while people study', async () => {
  const d = copy('busy'), s = await run('rust', d), o = await owner(s), item = 'h:あ', items = JSON.parse((await import('node:zlib')).gunzipSync((await ask(o, 'GET', '/api/content')).raw)).items.slice(0, 50).map(i => i.id); let going = true, n = 0, lost = 0; const kept = [], odd = [];
  const study = async k => { let me = await signIn(s, k % 2 ? OWNER : { ...GUEST, name: 'Changed' }); while (going) { const id = `b${n++}`, a = k % 4 === 3 ? await ask(me, 'GET', '/api/state') : await ask(me, 'POST', '/api/reviews', { reviews: [{ id, item: items[n % 50] || item, skill: 'recognise', rating: 3, ts: Date.now() }] }); if (a.status === 401) { lost++; const back = await ask(me, 'POST', '/api/login', { name: k % 2 ? 'Owner' : 'Guest', key: k % 2 ? OWNER.key : GUEST.key }); if (back.status !== 200) odd.push(back.status); } else if (a.status !== 200) odd.push(`${a.status} ${a.raw}`); else if (k % 4 !== 3) kept.push(id); } };
  const people = Array.from({ length: 8 }, (_, k) => study(k)); const times = []; for (let i = 0; i < 6; i++) { await new Promise(r => setTimeout(r, 250)); const t = Date.now(), a = await ask(o, 'POST', '/api/admin/backup', { do: 'restore', name: backup }); times.push(Date.now() - t); assert.equal(a.status, 200, String(a.raw)); await owner(s).then(x => { o.cookie = x.cookie; }); }
  // Two at once: one goes ahead.
  const two = await Promise.all([1, 2].map(() => ask(o, 'POST', '/api/admin/backup', { do: 'restore', name: backup }))); assert.ok(two.some(a => a.status === 200)); for (const a of two) assert.ok([200, 409, 401, 423].includes(a.status), String(a.raw)); going = false; await Promise.all(people); assert.deepEqual(odd, []); await s.stop(); whole(d); clean(d);
  const all = new Set([join(d, 'kakueki.db'), ...saved(d).filter(f => f.startsWith('before-restore-')).map(f => join(d, 'backups', f))].flatMap(f => look(f, 'SELECT id FROM reviews').map(r => r.id))); assert.deepEqual(kept.filter(id => !all.has(id)), [], 'every answer that was accepted is in the database or in a copy'); assert.ok(kept.length > 50 && lost > 0, `${kept.length} ${lost}`);
});

part('a restore doesn\'t bring back what was taken away', async () => {
  const d = copy('revive'), s = await run('rust', d), o = await owner(s), stolen = await signIn(s), still = await signIn(s), { code } = await good(o, 'POST', '/api/admin/user', { id: 2, do: 'reset' }), { name } = await good(o, 'POST', '/api/admin/backup', { do: 'make' }); await good(stolen, 'POST', '/api/logout', {}); const use = async () => (await ask({ url: s.url }, 'POST', '/api/recover', { ...person('Changed', 'new'), code: await keyOfCode(code) })).status; assert.equal(await use(), 200);
  const copyOf = { url: s.url, cookie: still.cookie }; stolen.cookie = (await signIn(s)).cookie; const later = (await good(o, 'POST', '/api/admin/backup', { do: 'make' })).name, thief = { url: s.url, cookie: stolen.cookie }; await good(stolen, 'POST', '/api/logout', {});
  const made = (await ask({ url: s.url }, 'POST', '/api/salt', { name: 'nobody' })).json.salt; await good(o, 'POST', '/api/admin/backup', { do: 'restore', name: later }); assert.equal((await ask(thief, 'GET', '/api/state')).status, 401, 'a device that was signed out stays out'); assert.equal((await ask(copyOf, 'GET', '/api/state')).status, 200, 'one that\'s signed in stays in'); assert.equal((await ask(o, 'POST', '/api/admin/settings', {})).status, 423, 'the password is needed again'); assert.equal((await ask({ url: s.url }, 'POST', '/api/salt', { name: 'nobody' })).json.salt, made);
  await unlock(o); await good(o, 'POST', '/api/admin/backup', { do: 'restore', name }); assert.equal(await use(), 401, 'a used code stays used'); await s.stop();
});

part('damaged and foreign files are refused', async () => {
  const d = copy('bad'), b = join(d, 'backups'), raw = readFileSync(join(b, backup)), put = (n, v) => writeFileSync(join(b, n), v), sql = (n, q) => { rmSync(join(b, n), { force: true }); change(join(b, n), q); }, with1 = (n, q) => { put(n, raw); change(join(b, n), q); };
  put('empty.db', ''); put('text.db', 'not a database'); put('short.db', raw.subarray(0, raw.length - 8192)); put('head.db', raw.subarray(0, 4096)); put('zeros.db', Buffer.concat([raw.subarray(0, 8192), Buffer.alloc(8192), raw.subarray(16384)])); const flip = Buffer.from(raw); for (let i = 4096; i < flip.length; i += 4096) flip[i] ^= 0xff; put('flipped.db', flip);
  sql('foreign.db', 'CREATE TABLE notes(a); INSERT INTO notes VALUES(1)'); sql('users.db', "CREATE TABLE users(id INTEGER PRIMARY KEY, email TEXT); INSERT INTO users VALUES(1,'a')"); with1('nobody.db', 'DELETE FROM users'); with1('other-cards.db', 'DROP TABLE cards; CREATE TABLE cards(user, item)'); with1('trigger.db', 'CREATE TRIGGER t AFTER INSERT ON reviews BEGIN DELETE FROM users; END'); with1('view.db', 'CREATE VIEW v AS SELECT 1');
  mkdirSync(join(b, 'folder.db')); const bad = ['empty', 'text', 'short', 'head', 'zeros', 'flipped', 'foreign', 'users', 'nobody', 'other-cards', 'trigger', 'view', 'folder', 'missing'].map(x => x + '.db'); if (process.platform !== 'win32') { symlinkSync(join(d, 'kakueki.db'), join(b, 'link.db')); bad.push('link.db'); }
  const s = await run('rust', d), o = await owner(s), was = saved(d); for (const name of [...bad, '../kakueki.db', '', undefined, 5, '/etc/hosts', backup + '\0']) { const a = await ask(o, 'POST', '/api/admin/backup', { do: 'restore', name }); assert.equal(a.status, 400, `${name}: ${a.raw}`); assert.equal(a.json.error, 'That backup is missing or damaged, so nothing was changed.'); assert.ok(!existsSync(join(d, 'restore-next.db')) && !existsSync(join(d, 'restore-try')), name); }
  assert.deepEqual(saved(d), was); const { log, backups } = await good(o, 'GET', '/api/admin'); assert.ok(log.some(l => l.level === 'warn' && /short\.db can't be restored/.test(l.text))); assert.ok(!backups.some(x => /folder|link/.test(x.name))); assert.ok(!JSON.stringify(log).includes(process.env.HOME || '\0')); assert.match((await ask(o, 'GET', '/api/admin/backup?name=link.db')).json.error, /gone/);
  // An older backup, from before some tables and columns, is brought up to date.
  with1('older.db', 'DROP TABLE secrets; DROP TABLE scenes; ALTER TABLE users DROP COLUMN reset_until'); await good(o, 'POST', '/api/admin/backup', { do: 'restore', name: 'older.db' }); await owner(s); await s.stop(); assert.equal(names(d), 'Owner,Guest'); whole(d); rmSync(join(b, 'folder.db'), { recursive: true }); rmSync(join(b, 'link.db'), { force: true }); clean(d);
});

part('what a stop can leave behind is dealt with at the start', async () => {
  // Node copies a backup straight to this name, so it can be half a file.
  const half = copy('half'); writeFileSync(join(half, 'restore-next.db'), readFileSync(join(half, 'backups', backup)).subarray(0, 20000)); let s = await run('rust', half); await s.stop(); assert.equal(names(half), 'Owner,Changed'); clean(half);
  // With the database already gone, starting empty would look as if everyone's progress had vanished.
  const worse = copy('worse'); writeFileSync(join(worse, 'restore-next.db'), 'x'); for (const x of ['', '-wal', '-shm']) rmSync(join(worse, 'kakueki.db' + x), { force: true }); await assert.rejects(run('rust', worse), /is damaged/); assert.ok(!existsSync(join(worse, 'kakueki.db')));
  // Changes the old database hadn't folded in yet mustn't end up in the new one.
  const wal = copy('wal'); s = await run('rust', wal); await good(await owner(s), 'POST', '/api/settings', { goal: 7 }); assert.ok(existsSync(join(wal, 'kakueki.db-wal'))); await s.stop(); assert.ok(existsSync(join(wal, 'kakueki.db-wal'))); cpSync(join(wal, 'backups', backup), join(wal, 'restore-next.db')); writeFileSync(join(wal, 'backups/manual-half.db.new'), 'x'); s = await run('rust', wal); await owner(s); await s.stop(); assert.equal(names(wal), 'Owner,Guest'); whole(wal); clean(wal);
});

part('it restarts when asked, makes the daily backup, and keeps a log', async () => {
  const d = copy('daily'); writeFileSync(join(d, 'server.json'), '{"autoBackup":true}'); let s = await run('rust', d, { ALLOW_SIGNUP: '1' }), o = await owner(s), x; for (let i = 0; i < 40 && !(x = await good(o, 'GET', '/api/admin')).backups.some(b => b.name.startsWith('auto-')); i++) await new Promise(r => setTimeout(r, 50));
  assert.ok(x.backups[0].name.startsWith('auto-')); assert.ok(x.canRestart && x.signup && x.envSignup); assert.match(x.log[0].text, /^Kakueki is running at http/); assert.deepEqual(Object.keys(x.log[0]).sort(), ['level', 'text', 'ts']); await good(o, 'POST', '/api/admin/settings', { signup: false }); assert.equal((await ask({ url: s.url }, 'GET', '/api/status')).json.signup, true);
  await good(o, 'POST', '/api/admin/restart', {}); assert.equal(await s.ended, 75); s = await run('rust', d); o = await signIn(s); await new Promise(r => setTimeout(r, 300)); x = await good(o, 'GET', '/api/admin'); assert.equal(x.backups.filter(b => b.name.startsWith('auto-')).length, 1, 'once a day'); assert.equal(x.unlocked, false); await s.stop(); truncateSync(join(d, 'server.json'), 3); s = await run('rust', d); await owner(s); await s.stop();
});

// The Node side of this is in server/bringback.js.
part('one person can be brought back from a backup, and nobody else changes', { skip: !existsSync(join(root, 'server/bringback.js')) && 'this Node server can\'t do it yet' }, async t => {
  const dn = join(tmp, 'bring-n'), dr = join(tmp, 'bring-r'), n = await node(dn), r = await rust(dr), a = pair(n, r), U = '/api/admin/backup', names = { n: {}, r: {} }, sides = [[n, 'n', dn], [r, 'r', dr]], rows = (d, u, ts = ['users', 'reviews', 'exams', 'wallet', 'cards', 'sessions', 'reports', 'writing', 'scenes']) => JSON.stringify(ts.map(x => look(join(d, 'kakueki.db'), `SELECT * FROM ${x} WHERE ${x === 'users' ? 'id' : 'user'}=?`, u)));
  const as = async who => { const o = { url: n.url }, p = { url: r.url }; const b = pair(o, p); await b('POST', '/api/login', { name: who.name, key: who.key }); return b; }, both = sql => { for (const [, , d] of sides) change(join(d, 'kakueki.db'), sql); };
  await a('POST', '/api/signup', OWNER); await a('POST', '/api/admin/unlock', { key: OWNER.key }); await a('POST', '/api/admin/settings', { signup: true }); const join1 = async p => { const b = pair({ url: n.url }, { url: r.url }); assert.equal((await b('POST', '/api/signup', p)).status, 200); return b; }, robin = person('Robin', 'two red bikes'), sam = person('sam', 'one blue boat'), long = person('L'.repeat(40), 'long'), b = await join1(robin); await join1(sam); await join1(long);
  // made: when each account was made has to be the same on both sides for the answers to be
  both("UPDATE users SET created=1000+id"); const study = (u, k, tag) => both(`WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM c WHERE i<${k}) INSERT INTO reviews SELECT '${tag}'||i, ${u}, 'k:1', 'read', 3, 1000+i, 0.5, NULL FROM c; INSERT INTO exams(user,level,ts,seconds,result) VALUES(${u},'N5',${k},60,'{"right":1,"count":1,"sections":{},"detail":[],"estimate":null}'); INSERT INTO wallet VALUES(${u},'${tag}',${k},1); INSERT INTO reports(user,ts,kind,text,status) VALUES(${u},5,'idea','${tag} report','open')`);
  study(2, 5, 'r'); study(3, 3, 's'); await b('POST', '/api/settings', { goal: 9 }); assert.equal((await b('POST', U, { do: 'people', name: 'x.db' })).status, 403);
  const save = async k => { for (const [s, x] of sides) names[x][k] = (await good(s, 'POST', U, { do: 'make' })).name; }, at = async (k, body) => { const [x, y] = await Promise.all(sides.map(([s, z]) => ask(s, 'POST', U, { name: names[z][k], ...body }))); assert.equal(y.status, x.status, String(y.raw)); assert.deepEqual(y.json, x.json); return y.json; }, all = u => sides.map(([, , d]) => rows(d, u)), alike = u => { const [x, y] = sides.map(([, , d]) => rows(d, u, ['reviews', 'exams', 'wallet', 'cards', 'writing', 'scenes', 'reports'])); assert.equal(y, x); };
  await save('one'); study(2, 2, 'extra'); study(3, 4, 'later'); study(1, 2, 'mine'); both("UPDATE users SET name='Rob' WHERE id=2"); await b('POST', '/api/settings', { goal: 30 }); const others = [all(1), all(3)], same3 = () => assert.deepEqual([all(1), all(3)], others);
  // Still here: their progress and settings go back, and they stay signed in.
  const list = (await at('one', { do: 'people' })).people; assert.deepEqual(list.map(p => [p.was, p.name, p.here]), [['L'.repeat(40), 'L'.repeat(40), true], ['Owner', 'Owner', true], ['Robin', 'Rob', true], ['sam', 'sam', true]]); assert.ok(!/pass|salt|recovery|settings|created/.test(JSON.stringify(list)));
  assert.deepEqual(await at('one', { do: 'bring-back', id: '2' }), { id: 2, name: 'Rob', back: false }); const st = (await b('GET', '/api/state')).json; assert.equal(st.settings.goal, 9); assert.equal(look(join(dr, 'kakueki.db'), 'SELECT count(*) n FROM reviews WHERE user=2')[0].n, 5); assert.equal(look(join(dr, 'kakueki.db'), 'SELECT count(*) n FROM reports WHERE user=2')[0].n, 2); alike(2); same3();
  // Gone: the account comes back with its password, and no old sign-ins.
  both("UPDATE users SET reset='x', reset_until=9e15 WHERE id=2"); await save('two'); await a('POST', '/api/admin/user', { id: 2, do: 'remove' }); assert.deepEqual(await at('two', { do: 'bring-back', id: 2 }), { id: 2, name: 'Rob', back: true }); assert.deepEqual(look(join(dr, 'kakueki.db'), 'SELECT reset, reset_until FROM users WHERE id=2'), [{ reset: null, reset_until: null }]); assert.equal((await b('GET', '/api/state')).status, 401); await a('POST', '/api/admin/user', { id: 2, do: 'remove' });
  assert.deepEqual(await at('one', { do: 'bring-back', id: 2 }), { id: 2, name: 'Robin', back: true }); assert.equal((await (await as(robin))('GET', '/api/state')).json.settings.goal, 9); alike(2); same3();
  // Someone new has their number and their name by now.
  await a('POST', '/api/admin/user', { id: 4, do: 'remove' }); await a('POST', '/api/admin/user', { id: 3, do: 'remove' }); await a('POST', '/api/admin/user', { id: 2, do: 'remove' }); await join1({ ...person('ROBIN', 'someone new') }); study(2, 1, 'new'); both('UPDATE users SET created=5000 WHERE id=2'); const fresh = all(2); assert.equal((await at('one', { do: 'people' })).people.find(p => p.was === 'Robin').name, 'Robin 2');
  const again = await at('one', { do: 'bring-back', id: 2 }); assert.deepEqual([again.name, again.back, again.id], ['Robin 2', true, 3]); assert.deepEqual(all(2), fresh); alike(3); await (await as({ ...robin, name: 'Robin 2' }))('GET', '/api/state'); assert.equal((await at('one', { do: 'bring-back', id: 3 })).id, 4);
  // Older backups, and ones that can't be used.
  for (const [, x, d] of sides) { for (const [f, q] of [['older', 'DROP TABLE scenes; ALTER TABLE users DROP COLUMN reset_until; ALTER TABLE exams DROP COLUMN seconds'], ['clash', 'DROP TABLE wallet; CREATE TABLE wallet(user, key, amount, ts); INSERT INTO wallet VALUES(2,NULL,1,1)']]) { cpSync(join(d, 'backups', names[x].one), join(d, 'backups', f + '.db')); change(join(d, 'backups', f + '.db'), q); } writeFileSync(join(d, 'backups/broken.db'), 'not a database'); }
  const was = all(2); for (const name of ['clash.db', 'broken.db', '../kakueki.db', 'none.db', undefined]) for (const b of [{ do: 'people' }, { do: 'bring-back', id: 2 }]) { const s = (await a('POST', U, { ...b, name })).status; assert.ok([200, 400, 404].includes(s) && (s !== 200 || b.do === 'people'), `${name} ${s}`); } for (const id of [999, 'x', null, 0]) assert.equal((await a('POST', U, { do: 'bring-back', name: 'older.db', id })).status, 404); assert.deepEqual(all(2), was);
  assert.equal((await a('POST', U, { do: 'bring-back', name: 'older.db', id: 2 })).json.name, 'Robin 3'); assert.ok((await good(r, 'GET', '/api/admin')).backups.some(x => x.name.startsWith('before-return-')));
  for (const to of ['plain', 'something else', 'plain', 5, 'kawaii']) { await a('POST', '/api/settings', { serverLook: to }); const [x, y] = [await good(n, 'GET', '/api/admin'), await good(r, 'GET', '/api/admin')]; assert.equal(y.look, x.look); }
  // A name that's already as long as it can be still fits, so they can sign in.
  for (const [was, now] of [['M'.repeat(40), 'M'.repeat(38) + ' 2'], ['N'.repeat(38) + '\u{1F686}', 'N'.repeat(38) + ' 2'], ['O'.repeat(37) + '\u{1F686}', 'O'.repeat(37) + ' 2']]) {
    const p = person(was, 'long ' + was[0]); await join1(p); await save(was); const { id } = look(join(dn, 'kakueki.db'), `SELECT id FROM users WHERE name='${was}'`)[0]; both(`UPDATE users SET created=created+1 WHERE id=${id}`);
    assert.equal((await at(was, { do: 'people' })).people.find(x => x.id === id).name, now); assert.equal((await at(was, { do: 'bring-back', id })).name, now); await (await as({ ...p, name: now }))('GET', '/api/me');
    for (const s of [n, r]) assert.equal((await ask({ url: s.url }, 'POST', '/api/login', { name: now, key: p.key })).status, 200);
  }
  await n.stop(); await r.stop(); whole(dr);
});

test('the owner\'s page', { concurrency: 4 }, t => Promise.all(parts.map(p => t.test(...p))));
