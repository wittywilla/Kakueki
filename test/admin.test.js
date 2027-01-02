import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import { createServer } from 'node:http'; import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { createApp } from '../server/index.js'; import { createUpdates, newer, untar } from '../server/updates.js'; import { finishRestore } from '../server/backups.js'; import { keyOfCode } from '../server/accounts.js'; import { scrub } from '../server/log.js'; import { settle } from '../start.mjs';
const K = s => createHash('sha256').update(s).digest('hex'), as = (name, pw) => ({ name, salt: K('s' + pw).slice(0, 32), key: K(pw), recovery: K('r' + pw) });
// Removed at the very end: Windows won't delete a folder while a database in it is still open.
const temps = [], temp = () => { const d = mkdtempSync(join(tmpdir(), 'kk-admin-')); temps.push(d); return d; };
after(() => { for (const d of temps) rmSync(d, { recursive: true, force: true, maxRetries: 5 }); });
async function open(t, dir, opt = {}) {
  const app = createApp({ dataDir: dir, ...opt }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); t.after(() => { app.server.close(); app.server.closeAllConnections(); try { app.db.close(); } catch {} });
  const at = `http://127.0.0.1:${app.server.address().port}/api/`, who = () => { let cookie = ''; return async (path, body) => { const r = await fetch(at + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body) }); const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; return { status: r.status, ...(await r.json().catch(() => ({}))) }; }; };
  return { app, who };
}
const tar = files => { const out = []; for (const [name, text] of Object.entries(files)) { const b = Buffer.from(text), h = Buffer.alloc(512); h.write(name); h.write('0000755', 100); h.write(b.length.toString(8).padStart(11, '0'), 124); h.write('0', 156); out.push(h, b, Buffer.alloc((512 - b.length % 512) % 512)); } return Buffer.concat([...out, Buffer.alloc(1024)]); };

test('only the owner can manage the server, and changes need the password again', async t => {
  const { who } = await open(t, temp(t), { allowSignup: true }), a = who(), b = who();
  await a('signup', as('Owner', 'password-1')); await b('signup', as('Guest', 'password-2'));
  assert.equal((await who()('admin')).status, 401); assert.equal((await b('admin')).status, 403); assert.equal((await b('admin/unlock', { key: K('password-2') })).status, 403); assert.equal((await b('admin/log')).status, 404);
  const d = await a('admin'); assert.equal(d.status, 200); assert.deepEqual(d.users.map(u => [u.name, u.owner]), [['Owner', true], ['Guest', false]]); assert.ok(!JSON.stringify(d).includes('pass'));
  const guest = d.users[1].id; assert.equal((await a('admin/user', { id: guest, do: 'reset' })).status, 423); assert.equal((await a('admin/backup?name=x.db')).status, 423); assert.equal((await a('admin/unlock', { key: K('nope') })).status, 403); assert.equal((await a('admin/unlock', { key: K('password-1') })).status, 200);
  const { code } = await a('admin/user', { id: guest, do: 'reset' }); assert.equal((await b('state')).status, 200, 'nothing changes until the code is used'); const c = who(), key = await keyOfCode(code); assert.equal((await c('recover', { ...as('Guest', 'password-3'), code: key })).status, 200); assert.equal((await b('state')).status, 401, 'signed out elsewhere'); assert.equal((await c('recover', { ...as('Guest', 'password-4'), code: key })).status, 401, 'works once'); assert.equal((await b('login', as('Guest', 'password-2'))).status, 401); assert.equal((await b('login', as('Guest', 'password-3'))).status, 200);
  assert.equal((await a('admin/user', { id: d.users[0].id, do: 'remove' })).status, 400, 'the owner stays'); assert.equal((await a('admin/user', { id: guest, do: 'remove' })).status, 200); assert.equal((await a('admin')).users.length, 1); assert.ok((await a('admin')).backups.some(x => x.name.startsWith('before-removal-')));
});
test('the owner can open and close sign-ups without a restart', async t => {
  const { who } = await open(t, temp(t)), a = who(); await a('signup', as('Owner', 'password-1')); assert.equal((await who()('signup', as('B', 'password-2'))).status, 403);
  await a('admin/unlock', { key: K('password-1') }); await a('admin/settings', { signup: true, channel: 'nonsense' }); assert.equal((await who()('signup', as('B', 'password-2'))).status, 200); assert.equal((await a('admin')).channel, 'alpha');
});
test('lesson edits are checked, kept apart from the original, and can be undone', async t => {
  const dir = temp(t), { who, app } = await open(t, dir), a = who(); await a('signup', as('Owner', 'password-1')); await a('admin/unlock', { key: K('password-1') });
  const file = 'vocab-n5.txt', f = await a('admin/lesson?file=' + file), row = f.text.split('\n').find(l => l && !l.startsWith('#')), [w, k, p, en] = row.split('|'), edit = (line, more) => a('admin/lesson', { file, text: f.text.replace(row, line), hash: f.hash, ...more });
  assert.equal((await a('admin/lesson?file=../server/index.js')).status, 404); assert.equal((await a('admin/lesson?file=course.json')).status, 404);
  const bad = await edit(`${w}|${k}`); assert.equal(bad.status, 422); assert.ok(bad.errors.length); assert.equal(app.content.byId.get(`v:${w}:${k}`).en, en);
  const saved = await edit(`${w}|${k}|${p}|${en} (edited)`); assert.equal(saved.status, 200); assert.equal(app.content.byId.get(`v:${w}:${k}`).en, en + ' (edited)'); assert.ok(!readFileSync(new URL('../content/' + file, import.meta.url), 'utf8').includes('(edited)')); assert.ok((await a('admin')).lessons.find(l => l.file === file).edited);
  assert.equal((await edit(row)).status, 409, 'an old copy cannot overwrite a newer one');
  const g = await a('admin/lesson?file=' + file), renamed = g.text.replace(`${w}|${k}|`, `${w}|テスト|`), lost = await a('admin/lesson', { file, text: renamed, hash: g.hash }); assert.equal(lost.status, 422); assert.deepEqual(lost.lost, [{ id: `v:${w}:${k}`, guess: `v:${w}:テスト` }]);
  assert.equal((await a('admin/lesson', { file, text: renamed, hash: g.hash, keep: true })).status, 200); assert.match((await a('admin/lesson?file=moves.txt')).text, new RegExp(`v:${w}:${k} -> v:${w}:テスト`)); assert.ok(app.content.byId.has(`v:${w}:テスト`));
  const h = await open(t, dir); assert.ok(h.app.content.byId.has(`v:${w}:テスト`), 'edits survive a restart');
});
test('undo and "use the original" bring a lesson back', async t => {
  const { who } = await open(t, temp(t)), a = who(); await a('signup', as('Owner', 'password-1')); await a('admin/unlock', { key: K('password-1') }); const file = 'pitch.txt', f = await a('admin/lesson?file=' + file);
  const x = await a('admin/lesson', { file, text: f.text + '# one\n', hash: f.hash }), y = await a('admin/lesson', { file, text: x.text + '# two\n', hash: x.hash }); assert.equal((await a('admin/lesson', { file, do: 'undo' })).text, x.text); const o = await a('admin/lesson', { file, do: 'reset' }); assert.equal(o.text, f.text); assert.equal(o.edited, false); assert.ok(y.edited);
});
test('a backup can be made and restored, and a damaged one is refused', async t => {
  const dir = temp(t), { app, who } = await open(t, dir), a = who(); await a('signup', as('Owner', 'password-1')); await a('admin/unlock', { key: K('password-1') }); const was = process.env.KAKUEKI_STARTER; delete process.env.KAKUEKI_STARTER; t.after(() => { if (was !== undefined) process.env.KAKUEKI_STARTER = was; });
  const { name } = await a('admin/backup', { do: 'make' }); assert.equal((await a('admin/backup', { do: 'restore', name: '../kakueki.db' })).status, 400); assert.equal((await a('admin/backup', { do: 'restore', name })).status, 400, 'no restart, no restore');
  const { createBackups } = await import('../server/backups.js'), b = createBackups(app.db, dir); writeFileSync(join(dir, 'backups/broken.db'), 'not a database'); assert.equal(b.restore('broken.db'), false); assert.ok(!existsSync(join(dir, 'restore-next.db')));
  app.db.exec("UPDATE users SET name='Changed'"); assert.ok(b.restore(name)); app.db.close(); assert.ok(finishRestore(dir)); const n = await open(t, dir); assert.equal(n.app.db.prepare('SELECT name FROM users').get().name, 'Owner');
  const c = createBackups(n.app.db, dir), autos = () => c.list().filter(x => x.name.startsWith('auto-')).length; c.daily(); c.daily(); assert.equal(autos(), 1, 'once a day'); assert.ok(readdirSync(join(dir, 'backups')).some(f => f.startsWith('before-restore-')));
});
test('reports reach the owner with only what was sent, and private details are hidden', async t => {
  const { who } = await open(t, temp(t), { allowSignup: true }), a = who(), b = who(); await a('signup', as('Owner', 'password-1')); await b('signup', as('Guest', 'password-2'));
  assert.equal((await who()('report', { text: 'hello there' })).status, 401); assert.equal((await b('report', { text: 'hi' })).status, 400); assert.equal((await b('report', { kind: 'problem', text: 'The map is blank', logs: 'from 192.168.1.20 me@example.com' })).status, 200); assert.equal((await b('report', { text: 'No logs here' })).status, 200);
  const { reports } = await a('admin/reports'); assert.equal(reports.length, 2); const r = reports.flatMap(g => g.reports).find(x => x.logs); assert.equal(r.name, 'Guest'); assert.equal(r.logs, 'from [address] [email]'); const i = await a('admin/issue?id=' + r.id); assert.ok(!JSON.stringify(i).includes('Guest')); assert.ok(i.text.includes('The map is blank')); assert.match(i.title, /^\[.+\] /);
  assert.equal((await b('admin/reports')).status, 403); await a('admin/report', { id: r.id, done: true }); assert.equal((await a('admin')).reports, 1); assert.equal(scrub('/Users/someone-real/x at 127.0.0.1'), '/Users/someone/x at 127.0.0.1');
});
test('channels only ever offer something newer', async t => {
  assert.ok(newer('0.2.0-alpha', '0.1.9')); assert.ok(newer('0.1.0', '0.1.0-beta')); assert.ok(newer('0.1.0-beta', '0.1.0-alpha')); assert.ok(!newer('0.1.0-alpha', '0.1.0')); assert.ok(!newer('nonsense', '0.1.0'));
  let answers = {}; const s = createServer((q, r) => { const k = decodeURIComponent(q.url).replace('/repos/wittywilla/Kakueki/', ''), v = answers[k]; r.writeHead(v ? 200 : 404).end(JSON.stringify(v || {})); }); await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { s.close(); s.closeAllConnections(); });
  const root = temp(t), rel = (tag, x) => ({ tag_name: tag, body: 'n', published_at: 'd', ...x }), mk = b => { writeFileSync(join(root, 'package.json'), '{"name":"kakueki","version":"0.2.0-alpha"}'); if (b) writeFileSync(join(root, '.build.json'), JSON.stringify(b)); return createUpdates({ root, db: null, api: `http://127.0.0.1:${s.address().port}` }); };
  answers['releases?per_page=50'] = [rel('v0.3.0-alpha'), rel('v0.9.0-alpha', { draft: true }), rel('v0.2.1-beta'), rel('v0.1.0')]; const u = mk(); assert.equal((await u.check('alpha')).version, '0.3.0-alpha'); assert.equal((await u.check('beta')).version, '0.2.1-beta'); assert.deepEqual(await u.check('stable'), { current: true });
  assert.deepEqual(await u.check('testing'), { none: true }); const c = { sha: 'b'.repeat(40), commit: { message: 'New thing', committer: { date: 'd' } } }, v = mk({ commit: 'a'.repeat(40) }), cmp = `compare/${c.sha}...${'a'.repeat(40)}`; answers['commits/testing'] = c;
  answers[cmp] = { behind_by: 2, commits: [] }; assert.equal((await v.check('testing')).ref, c.sha); answers[cmp] = { behind_by: 2, commits: [{ parents: [1, 2] }] }; assert.equal((await v.check('testing')).ref, c.sha, 'a merge alone is not a step back'); answers[cmp] = { behind_by: 1, commits: [{ parents: [1] }] }; assert.deepEqual(await v.check('testing'), { current: true }); answers[cmp] = { behind_by: 0, commits: [] }; assert.deepEqual(await v.check('testing'), { current: true });
});
test('downloads unpack safely', t => {
  const d = temp(t); assert.equal(untar(tar({ 'K-1/a.txt': 'A', 'K-1/sub/b.sh': 'B' }), d), 2); assert.equal(readFileSync(join(d, 'sub/b.sh'), 'utf8'), 'B'); assert.throws(() => untar(tar({ 'K-1/../../x': 'bad' }), d), /unsafe/); assert.throws(() => untar(tar({ 'K-1/a': 'x'.repeat(900) }).subarray(0, 700), d), /damaged/);
});
test('a new version goes in, keeps personal files, and can come out again', t => {
  const root = temp(t), put = (f, s) => { mkdirSync(join(root, f, '..'), { recursive: true }); writeFileSync(join(root, f), s); }, get = f => readFileSync(join(root, f), 'utf8'), quiet = () => {}; for (const [f, s] of [['package.json', '1'], ['server/index.js', 'old'], ['server/gone.js', 'x'], ['data/mine', 'progress'], ['.env', 'secret'], ['.update/next/package.json', '2'], ['.update/next/server/index.js', 'new'], ['.update/next/data/evil', 'x'], ['.update/ready', '2']]) put(f, s);
  assert.equal(settle(root, quiet), true); assert.equal(get('server/index.js'), 'new'); assert.ok(!existsSync(join(root, 'server/gone.js'))); assert.equal(get('data/mine'), 'progress'); assert.ok(!existsSync(join(root, 'data/evil'))); assert.equal(get('.env'), 'secret'); assert.equal(settle(root, quiet), false);
  put('.update/go-back', ''); settle(root, quiet); assert.equal(get('server/index.js'), 'old'); assert.ok(existsSync(join(root, 'server/gone.js'))); assert.equal(get('data/mine'), 'progress');
});
test('the app shell lists the new pages for offline use', () => { const sw = readFileSync(new URL('../client/sw.js', import.meta.url), 'utf8'), own = readdirSync(new URL('../client/', import.meta.url)).filter(f => /^server(-\w+)?\.(js|css|html)$/.test(f)); assert.ok(own.length > 9); for (const f of ['report.js', ...own]) assert.ok(sw.includes(`'/${f}'`), f); });
test('search on the server pages leads somewhere, and every guide link has a heading', () => {
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), names = readdirSync(new URL('../client/', import.meta.url)).filter(f => /^server-\w+\.js$/.test(f)), all = names.map(f => read('client/' + f)).join('\n'), room = read('client/server-room.js');
  const pages = [...room.matchAll(/\{ id: '(\w+)'/g)].map(m => m[1]), finds = room.slice(room.indexOf('const FINDS'), room.indexOf('];', room.indexOf('const FINDS'))), to = [...finds.matchAll(/', '(\w+(?:\/\w+)?)', '/g)].map(m => m[1]); assert.ok(pages.length === 9 && to.length > 15);
  for (const t of to) { const [page, part] = t.split('/'); assert.ok(pages.includes(page), t); if (part) assert.ok(all.includes(`'sv-${part}'`) || all.includes(`['${part}', `) || all.includes(`way('${part}', `) || all.includes(`what === '${part}'`), t); }
  const heads = f => [...read(`docs/${f}.md`).matchAll(/^#+ (.+)$/gm)].map(m => m[1].toLowerCase().replace(/[^\w\- ]/g, '').replace(/ /g, '-'));
  for (const [, f, at] of [...all.matchAll(/docs\(d, '([A-Z]+)', '([\w-]+)'\)/g), ...[...room.matchAll(/guide: '([\w-]+)'/g)].map(m => [0, 'SERVER', m[1]])]) assert.ok(heads(f).includes(at), `${f}#${at}`);
});

test('the server knows where other devices can find it', async () => {
  const { whereabouts } = await import('../server/home.js'), ip = (address, internal = false, family = 'IPv4') => ({ address, internal, family }), cards = { lo: [ip('127.0.0.1', true)], en0: [ip('192.168.1.20'), ip('fe80::1', false, 'IPv6')], en1: [ip('169.254.3.4')], wt0: [ip('100.74.76.17')] };
  assert.deepEqual(whereabouts(cards, 'My-Mac.lan', false, 4649), { docker: false, port: 4649, name: 'my-mac.local', home: ['192.168.1.20'], away: ['100.74.76.17'] });
  assert.deepEqual(whereabouts(cards, 'f00d', true, 4649), { docker: true, port: 4649, name: null, home: [], away: [] });
  assert.equal(whereabouts(cards, 'bad name {', false).name, null);
});

test('inside the desktop app it never replaces itself, and only answers on its own computer', async t => {
  process.env.KAKUEKI_DESKTOP = '1'; t.after(() => { delete process.env.KAKUEKI_DESKTOP; }); const { app, who } = await open(t, temp(t)), a = who(); await a('signup', as('Owner', 'password-1'));
  assert.equal((await a('status')).desktop, true); assert.equal((await a('state')).user.desktop, true); await a('admin/unlock', { key: K('password-1') });
  const d = await a('admin'); assert.match(d.updateBlocked, /desktop app/); assert.equal(d.canGoBack, false); const r = await a('admin/install-update', {}); assert.equal(r.status, 400); assert.match(r.error, /desktop app/);
  await a('admin/settings', { home: true }); for (const h of [undefined, '127.0.0.1', '0.0.0.0']) assert.equal(app.admin.host(h), '127.0.0.1');
});
test('the look of the server pages is kept with the owner', async t => {
  const { who } = await open(t, temp(t)), a = who(); await a('signup', as('Owner', 'password-1')); const look = async () => (await a('admin')).look;
  assert.equal(await look(), 'kawaii'); for (const [to, is] of [['plain', 'plain'], ['something else', 'kawaii'], ['plain', 'plain'], ['kawaii', 'kawaii']]) { await a('settings', { serverLook: to }); assert.equal(await look(), is); }
});
test('old links to the server pages still lead somewhere, and its page needs nothing that isn\'t there', async () => {
  const read = f => readFileSync(new URL('../client/' + f, import.meta.url), 'utf8'), src = read('server.js'), { roomPath } = new Function(src.slice(src.indexOf('const MOVED'), src.indexOf('export function serverPage')).replace('export const', 'const') + ';return { roomPath };')(), pages = [...read('server-room.js').matchAll(/\{ id: '(\w+)'/g)].map(m => m[1]);
  for (const [from, to] of [[['overview'], '#/status'], [['connect', 'phone'], '#/devices/phone'], [['reports'], '#/problems'], [['log'], '#/problems/log'], [['voice'], '#/options/recorded'], [['voice', 'extras'], '#/options/extras'], [['settings', 'port'], '#/options/port'], [['lessons', 'vocab-n5.txt'], '#/lessons/vocab-n5.txt'], [[], '#/status']]) { assert.equal(roomPath(...from), to); assert.ok(pages.includes(to.split('/')[1]), to); }
  const html = read('server.html'), here = readdirSync(new URL('../client/', import.meta.url)); for (const [, f] of html.matchAll(/(?:src|href)="\/([\w.-]+)"/g)) assert.ok(here.includes(f), f);
  assert.ok(!/"\/(?:style|kawaii|server)\.css"|"\/app\.js"/.test(html), 'the learning app\'s look stays out'); assert.ok(!/<script>/.test(html));
});
test('one person can be brought back from a backup, and nobody else changes', async t => {
  const dir = temp(t), { app, who } = await open(t, dir, { allowSignup: true }), a = who(), b = who(), c = who(), db = app.db; await a('signup', as('Owner', 'password-1')); await b('signup', as('Robin', 'password-2')); await c('signup', as('Sam', 'password-3')); const ids = Object.fromEntries(db.prepare('SELECT name, id FROM users').all().map(u => [u.name, u.id]));
  const study = (u, n, tag) => { for (let i = 0; i < n; i++) { db.prepare("INSERT INTO reviews(id,user,item,skill,rating,ts) VALUES(?,?,'k:1','read',3,?)").run(tag + i, u, 1000 + i); } db.prepare("INSERT INTO exams(user,level,ts,seconds,result) VALUES(?,'n5',?,60,'{\"right\":1,\"count\":1,\"sections\":{},\"detail\":[]}')").run(u, n); db.prepare('INSERT INTO wallet VALUES(?,?,?,1)').run(u, tag, n); }, all = u => JSON.stringify(['users', 'reviews', 'exams', 'wallet', 'cards', 'sessions'].map(x => db.prepare(`SELECT * FROM ${x} WHERE ${x === 'users' ? 'id' : 'user'}=?`).all(u))), count = u => db.prepare('SELECT count(*) n FROM reviews WHERE user=?').get(u).n;
  study(ids.Robin, 5, 'r'); study(ids.Sam, 3, 's'); assert.equal((await a('admin/backup', { do: 'people', name: 'x.db' })).status, 423, 'the password first'); await a('admin/unlock', { key: K('password-1') }); assert.equal((await b('admin/backup', { do: 'people', name: 'x.db' })).status, 403);
  const { name } = await a('admin/backup', { do: 'make' }); study(ids.Sam, 4, 'later'); study(ids.Owner, 2, 'mine'); study(ids.Robin, 2, 'extra');
  // Still here: only their progress goes back, and they stay signed in
  const sam = all(ids.Sam), own = all(ids.Owner); db.prepare("UPDATE users SET name='Rob' WHERE id=?").run(ids.Robin); const r1 = await a('admin/backup', { do: 'bring-back', name, id: ids.Robin }); assert.deepEqual([r1.status, r1.name, r1.back], [200, 'Rob', false]); assert.equal(count(ids.Robin), 5); assert.equal(db.prepare('SELECT count(*) n FROM exams WHERE user=?').get(ids.Robin).n, 1); assert.equal((await b('state')).status, 200); assert.equal(all(ids.Sam), sam); assert.equal(all(ids.Owner), own);
  // Gone: the account comes back, with its password
  await a('admin/user', { id: ids.Robin, do: 'remove' }); const { people } = await a('admin/backup', { do: 'people', name }); assert.deepEqual(people.map(p => [p.was, p.name, p.here]), [['Owner', 'Owner', true], ['Robin', 'Robin', false], ['Sam', 'Sam', true]]); assert.ok(!/pass|salt|recovery|settings/.test(JSON.stringify(people)));
  const r2 = await a('admin/backup', { do: 'bring-back', name, id: ids.Robin }); assert.deepEqual([r2.name, r2.back], ['Robin', true]); assert.equal(count(r2.id), 5); assert.equal((await who()('login', as('Robin', 'password-2'))).status, 200); assert.equal((await b('state')).status, 401, 'old sign-ins stay gone'); assert.equal(all(ids.Sam), sam); assert.equal(all(ids.Owner), own);
  // Someone new has their number and their name by now
  await a('admin/user', { id: r2.id, do: 'remove' }); await a('admin/user', { id: ids.Sam, do: 'remove' }); const n = who(); await new Promise(r => setTimeout(r, 5)); await n('signup', as('Robin', 'password-4')); const taken = db.prepare("SELECT id FROM users WHERE name='Robin'").get().id; assert.equal(taken, ids.Robin, 'the number is used again'); study(taken, 1, 'new'); const fresh = all(taken);
  const r3 = await a('admin/backup', { do: 'bring-back', name, id: ids.Robin }); assert.deepEqual([r3.name, r3.back], ['Robin 2', true]); assert.notEqual(r3.id, taken); assert.equal(count(r3.id), 5); assert.equal(all(taken), fresh); assert.equal((await who()('login', as('Robin 2', 'password-2'))).status, 200); assert.equal((await a('admin')).users[0].name, 'Owner');
  // A name that's already as long as it can be still fits with a number, or they couldn't sign in
  const long = 'N'.repeat(38) + '\u{1F686}'; await who()('signup', as(long, 'password-5')); const me = db.prepare('SELECT id FROM users WHERE name=?').get(long).id, { name: later } = await a('admin/backup', { do: 'make' }); await a('admin/user', { id: me, do: 'remove' }); await who()('signup', as(long, 'password-6'));
  await new Promise(r => setTimeout(r, 5)); db.prepare('UPDATE users SET created=created+1 WHERE name=?').run(long); const r4 = await a('admin/backup', { do: 'bring-back', name: later, id: me }); assert.equal(r4.name, 'N'.repeat(38) + ' 2'); assert.equal((await who()('login', as(r4.name, 'password-5'))).status, 200);
  // Nothing changes when it can't be done
  const was = all(taken); writeFileSync(join(dir, 'backups/broken.db'), 'not a database'); assert.equal((await a('admin/backup', { do: 'bring-back', name: 'broken.db', id: taken })).status, 400); assert.equal((await a('admin/backup', { do: 'bring-back', name, id: 999 })).status, 404); assert.equal((await a('admin/backup', { do: 'bring-back', name: '../kakueki.db', id: 1 })).status, 404); assert.equal(all(taken), was); assert.ok((await a('admin')).backups.some(x => x.name.startsWith('before-return-')));
});
test('the owner\'s address for using the server away from home is checked before it\'s saved', () => {
  const src = readFileSync(new URL('../client/server-away.js', import.meta.url), 'utf8'), at = src.indexOf('export function addressTrouble'), { addressTrouble: t } = new Function(src.slice(at, src.indexOf('\n}', at) + 2).replace('export ', '') + ';return { addressTrouble };')();
  for (const ok of ['home.example.com', 'Home.Example.com ', '203.0.113.7', '2001:db8::7', '[2001:db8::7]', 'a-b.example', '172.32.0.1']) assert.equal(t(ok), null, ok);
  for (const inside of ['192.168.1.20', '10.0.0.4', '172.16.5.1', '127.0.0.1', '169.254.1.1', 'localhost', 'kakueki.local', 'server.lan', '::1', 'fe80::1', 'fd00::2']) assert.match(t(inside), /only works inside/, inside);
  for (const no of ['', 'https://home.example.com', 'home.example.com/', 'home.example.com:4650', '203.0.113.7:4650', '203.0.113', '300.1.1.1', 'my home.com', '-a.com', 'home']) assert.match(t(no), /^Enter a name/, no);
});
