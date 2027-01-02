import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto'; import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { createApp } from '../server/index.js'; import { recentLog, keepLog } from '../server/log.js';
const K = s => createHash('sha256').update(s).digest('hex'), ID = n => ({ name: n, salt: K('s' + n).slice(0, 32), key: K(n), recovery: K('r' + n) }), today = new Date().toISOString().slice(0, 10); keepLog();
async function open(t) {
  const dir = mkdtempSync(join(tmpdir(), 'kk-erase-')), app = createApp({ dataDir: dir, allowSignup: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); t.after(() => { app.server.close(); app.server.closeAllConnections(); try { app.db.close(); } catch {} rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); });
  const at = `http://127.0.0.1:${app.server.address().port}/api/`, who = async (name, how = 'signup') => { let cookie = ''; const ask = async (path, body) => { const r = await fetch(at + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body) }), c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; return { status: r.status, ...(await r.json().catch(() => ({}))) }; }; ask.token = () => cookie.split('=')[1]; if (name) assert.equal((await ask(how, ID(name))).status, 200); return ask; };
  const words = app.content.items.filter(i => i.kind === 'vocab').map(i => i.id), kana = app.content.items.find(i => i.kind === 'kana').id, count = (t, id) => app.db.prepare(`SELECT count(*) n FROM "${t}" WHERE user=?`).get(id).n, idOf = name => app.db.prepare('SELECT id FROM users WHERE name=?').get(name)?.id;
  // Something in every part of Kakueki.
  const study = async (ask, tag) => {
    const era = (await ask('state')).era, go = async (p, b) => assert.equal((await ask(p, { era, ...b })).status, 200, p);
    await go('reviews', { reviews: words.slice(0, 30).map((item, i) => ({ id: `${tag}-answer-${i}`, item, skill: 'recognise', rating: 3, ts: Date.now() - 1000 * i, source: tag.slice(0, 18) })), day: today, zone: 0 }); await go('known', { items: words.slice(40, 45) }); await go('writing', { rows: [{ item: kana, stage: 2, clean: 1, tries: 3, ts: Date.now() }], day: today }); await go('tap', { day: today });
    await go('journeys', { id: app.content.journeys[0].id, score: 2, total: 3 }); await go('scenes', { id: app.content.spoken.talks[0].id, ending: 'done', day: today }); await go('buy', { id: 'cap' }); await go('room', { place: 'room', name: tag + '-room', look: {}, things: [['chabudai', 'mid', 640]] }); await go('settings', { theme: 'dark', line: 'N3', voice: tag + '-voice' });
    const qs = (await ask('exam?level=N5')).questions.slice(0, 3); await go('exam', { level: 'N5', ids: qs.map(q => q.id), answers: {}, seconds: 9 }); await go('graded/start', { level: 'N5', length: 'short', timer: 'off', sound: 'read', extra: 1 }); await go('report', { kind: 'idea', text: tag + ' wrote this report', logs: tag + ' logs' });
    await go('watched', { rows: [{ id: 'a-n5-1', what: 'seen', v: true, ts: Date.now() }] }); const talk = app.content.spoken.talks[1].id; const { era: __, ...sofar } = await ask('export'); await go('load', { id: tag + '-load-1', file: JSON.stringify({ ...sofar, scenes: Array.isArray(sofar.scenes) ? [...sofar.scenes, { id: talk, ending: 'done', times: 1, last: Date.now() }] : { ...sofar.scenes, [talk]: { done: 1 } } }) });
    const { copy } = await ask('join'), id = app.db.prepare('SELECT user FROM sessions WHERE token=?').get(K(ask.token())).user; await go('sync', { copy, now: Date.now(), events: [{ id: tag + '-event-1', kind: 'journeys', at: Date.now(), zone: 0, body: { id: app.content.journeys[0].id, score: 2, total: 3 } }], pull: null });
    app.db.prepare('INSERT INTO express VALUES(?,?,1,9,9,9,?,9,1,?)').run(id, 'stop:' + tag, '[9]', Date.now()); app.db.prepare('INSERT INTO express_runs VALUES(?,?,?,1,?,?)').run(id, tag + '-run', 'stop:' + tag, 'null', 'null');
    const { era: _, ...file } = await ask('export'); await go('join', { id: tag + '-join-1', how: 'combine', file: JSON.stringify({ ...file, status: undefined }) }); assert.equal((await ask('join')).kept.length, 1);
  };
  const owner = await who('Owner'); await owner('admin/unlock', { key: K('Owner') }); return { app, dir, who, study, owner, count, idOf, words, set: b => owner('admin/settings', b) };
}
// Every file there is, looked through byte by byte.
const everywhere = (dir, text, skip) => readdirSync(dir, { recursive: true }).filter(f => !skip?.test(f) && statSync(join(dir, f)).isFile()).filter(f => { const b = readFileSync(join(dir, f)); return b.includes(text) || b.includes(Buffer.from(text, 'utf16le')); });

const DOC = readFileSync(new URL('../server/ERASING.md', import.meta.url), 'utf8'), NOBODYS = DOC.match(/\*\*Not anyone's tables:\*\*([^.]*)\./)[1].match(/\w+/g);
// What's wrong with how a database keeps people's things. An empty list is fine.
function undecided(db) {
  const bad = [], Q = s => db.prepare(s).all();
  for (const { name } of Q("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'")) {
    const cols = Q(`PRAGMA table_info("${name}")`), keys = Q(`PRAGMA foreign_key_list("${name}")`).filter(k => k.table === 'users'), row = DOC.includes(`| ${name} |`), no = why => bad.push(`${name}: ${why}`);
    if (!row && !NOBODYS.includes(name)) no('server/ERASING.md has to say what a reset and a deletion do to it'); if (name === 'users') continue;
    for (const k of keys) if (!['CASCADE', 'SET NULL'].includes(k.on_delete)) no(`${k.from} has to go when that person is deleted`);
    for (const c of cols) if (/^(user|owner|person|people|who|by|from|to|maker|author|friend|guest|host|sender|giver|visitor|parent|child)(_?id)?$|(user|person)(_?id)?$/i.test(c.name) && /INT/i.test(c.type) && !keys.some(k => k.from === c.name)) no(`${c.name} looks like someone's number, so it needs REFERENCES users`);
    if (row && !cols.some(c => c.name === 'user')) no('a reset can only empty it if the person\'s column is called user'); if (!row && keys.length) no('it isn\'t nobody\'s, because it has people in it');
  }
  return bad;
}
test('every table that belongs to someone is written down, and goes with them', async t => {
  const { app } = await open(t), db = app.db; assert.deepEqual(undecided(db), []);
  // The check itself: each of these has to be noticed.
  for (const [sql, want] of [['CREATE TABLE room(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, item TEXT)', /ERASING/], ['CREATE TABLE room(user INTEGER, item TEXT)', /REFERENCES/], ['CREATE TABLE room(id TEXT, guest INTEGER)', /guest looks/], ['CREATE TABLE room(user INTEGER REFERENCES users, item TEXT)', /has to go/], ['CREATE TABLE room(note TEXT)', /ERASING/]]) { db.exec(sql); assert.match(undecided(db).join('\n'), want, sql); db.exec('DROP TABLE room'); }
});
test('resetting erases progress and keeps the account', async t => {
  const { who, study, count, idOf, app, dir } = await open(t), a = await who('Ada'), b = await who('Ada', 'login'), c = await who('Cy'), id = idOf('Ada'); await study(a, 'ada'); await study(c, 'cy');
  const see = await a('erase'); assert.deepEqual([see.reset, see.delete, see.wipes], [{ mode: 'self', request: null }, { mode: 'self', request: null }, false]); assert.deepEqual(see.has, { words: 35, answers: 30, days: 1, stories: 3, writing: 1, tests: 1, races: 1, reports: 1 });
  assert.equal((await a('erase', { what: 'reset', mode: 'self', key: K('wrong') })).status, 403); assert.equal((await a('erase', { what: 'reset', mode: 'self' })).status, 400); assert.equal((await a('erase', { what: 'all', mode: 'self', key: K('Ada') })).status, 400); assert.equal(count('reviews', id), 30, 'nothing yet');
  const was = await c('state'), r = await a('erase', { what: 'reset', mode: 'self', key: K('Ada') }); assert.ok(r.done && /^[0-9a-f]{16}$/.test(r.era));
  for (const x of ['cards', 'reviews', 'journeys', 'scenes', 'writing', 'wallet', 'exams', 'express', 'express_runs', 'synced', 'setting_times']) assert.equal(count(x, id), 0, x); assert.equal(count('reports', id), 1); for (const x of ['ada-answer', 'ada-run', 'ada-event']) assert.deepEqual(everywhere(dir, x), [], x);
  assert.deepEqual(app.db.prepare('SELECT tab, key FROM changes WHERE user=?').all(id).map(r => ({ ...r })), [{ tab: 'settings', key: '' }], 'the notes for syncing don\'t say what was there'); assert.equal(count('joins', id), 1);
  const s = await a('state'); assert.equal(s.settings.theme, 'dark'); assert.equal(s.settings.line, undefined); assert.equal(s.wallet.points, 0); assert.deepEqual(s.wallet.taps, []); assert.equal((await b('state')).status, 200, 'still signed in'); assert.deepEqual((await a('join')).kept, [], 'the backups are progress too');
  const now = await c('state'); assert.deepEqual([now.cards, now.wallet], [was.cards, was.wallet], 'nobody else is touched'); assert.equal((await who('Ada', 'login').then(x => x('state'))).status, 200);
  assert.equal(app.db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
});
test('nothing from before a reset comes back, from any device', async t => {
  const { who, study, count, idOf, words } = await open(t), a = await who('Ada'), b = await who('Ada', 'login'), id = idOf('Ada'); await study(a, 'ada'); const old = (await b('state')).era, { copy } = await b('join'), file = JSON.stringify(await b('export')), ahead = Date.now() + 9e7;
  const one = (x, ts = ahead) => ({ reviews: [{ id: x, item: words[0], skill: 'recognise', rating: 3, ts }], day: today, zone: 0 }); await a('erase', { what: 'reset', mode: 'self', key: K('Ada') });
  const late = [['reviews', one('late')], ['known', { items: [words[1]] }], ['tap', { day: today }], ['writing', { rows: [], day: today }], ['scenes', { id: 'x', ending: 'done' }], ['buy', { id: 'cap' }], ['journeys', { id: 'x' }], ['exam', { level: 'N5' }], ['express/start', {}], ['express/finish', { id: 'ada-run' }]];
  for (const [p, body] of late) for (const e of [{ era: old }, {}, { era: null }]) { const r = await b(p, { ...body, ...e }); assert.equal(r.status, 409, p); assert.equal(r.reset, true); }
  for (const x of ['cards', 'reviews', 'wallet', 'writing']) assert.equal(count(x, id), 0, x);
  const joined = await b('join', { id: 'ada-join-2', how: 'combine', file, copy }); assert.deepEqual([joined.status, joined.changed], [409, true], 'they chose while looking at something else'); const synced = await b('sync', { copy, now: Date.now(), events: [{ id: 'from-before', kind: 'reviews', at: Date.now(), zone: 0, body: one('late') }], pull: null }); assert.deepEqual([synced.status, synced.reset, synced.why], [409, true, 'reset']);
  const { era } = await b('state'); assert.notEqual(era, old); assert.equal((await b('join', { id: 'ada-join-1', how: 'combine', file })).again, true); assert.equal(count('reviews', id), 0, 'a late retry does nothing'); assert.equal((await b('reviews', { ...one('new'), era })).status, 200); assert.equal(count('reviews', id), 1);
  const c = await who('Cy'); assert.equal((await c('reviews', one('fine'))).status, 200, 'an older app works until there\'s been a reset');
});
test('after a deletion, nothing of them is left in the database or the data folder', async t => {
  const { who, study, owner, app, dir, idOf } = await open(t), name = 'Zephyrine Quokka', a = await who(name), b = await who(name, 'login'), c = await who('Cy'); await study(c, 'cymbal'); await study(a, 'zephyr'); const id = idOf(name), u = app.db.prepare('SELECT * FROM users WHERE id=?').get(id);
  const traces = [name, 'zephyr-answer', 'zephyr-voice', 'zephyr wrote', 'zephyr logs', 'zephyr-join', 'zephyr-run', 'zephyr-event', 'zephyr', u.pass, u.salt, u.recovery, u.era, K(a.token()), K(b.token())]; app.db.exec('PRAGMA wal_checkpoint(PASSIVE)'); for (const x of traces) assert.ok(everywhere(dir, x).length, 'the search itself works: ' + x);
  await owner('admin/backup', { do: 'make' }); assert.deepEqual((await a('erase')).backups, { daily: false, days: 7, other: true });
  await a('controls/on', { salt: K('s').slice(0, 32), key: K('pin'), recovery: K('code'), locks: [], most: null }); app.db.prepare("INSERT INTO erasures VALUES(?,'reset',1,'declined')").run(id);
  for (const { name: n } of app.db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all()) if (n !== 'users' && !NOBODYS.includes(n)) assert.ok(app.db.prepare(`SELECT count(*) n FROM "${n}" WHERE user=?`).get(id).n, `study() puts nothing in ${n}, so this can't tell whether it's erased`);
  const r = await a('erase', { what: 'delete', mode: 'self', key: K(name) }); assert.ok(r.gone); assert.equal((await a('state')).status, 401); assert.equal((await b('state')).status, 401, 'every device'); assert.equal((await b('reviews', { reviews: [] })).status, 401); assert.equal((await (await who())('login', ID(name))).status, 401);
  for (const x of traces) assert.deepEqual(everywhere(dir, x, /^backups/), [], x); for (const { name: n } of app.db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all()) if (app.db.prepare(`PRAGMA table_info("${n}")`).all().some(k => k.name === 'user')) assert.equal(app.db.prepare(`SELECT count(*) n FROM "${n}" WHERE user=?`).get(id).n, 0, n);
  assert.ok(everywhere(dir, 'cymbal').length, 'someone else\'s is still there'); assert.equal((await c('state')).cards.length, 35); assert.equal(everywhere(join(dir, 'backups'), name).length, 1, 'as the page says, older backups still have it'); assert.ok(!JSON.stringify(recentLog()).includes('Zephyr'));
});
test('a new account never inherits anything from the one before it', async t => {
  const { who, study, idOf } = await open(t), a = await who('Ada'), id = idOf('Ada'); await study(a, 'ada'); const { era } = await a('state'), { copy } = await a('join'); await a('erase', { what: 'delete', mode: 'self', key: K('Ada') });
  const b = await who('Ada'); assert.equal(idOf('Ada'), id, 'the number is used again'); assert.equal((await b('reviews', { reviews: [], era })).status, 409); assert.equal((await b('sync', { copy, now: Date.now(), events: [], pull: null })).status, 409); assert.equal((await b('state')).cards.length, 0);
});
test('wrong passwords are limited as for signing in, together with signing in', async t => {
  const { who, count, idOf, study } = await open(t), a = await who('Ada'); await study(a, 'ada'); const bad = () => a('erase', { what: 'delete', mode: 'self', key: K('guess') }), all = []; for (let i = 0; i < 9; i++) all.push((await bad()).status); assert.deepEqual(all, [...Array(8).fill(403), 429]);
  const b = await who(); assert.equal((await b('login', { ...ID('Ada'), key: K('x') })).status, 401); assert.equal((await b('login', { ...ID('Ada'), key: K('x') })).status, 401); assert.equal((await b('login', ID('Ada'))).status, 429, 'the guesses above count here too'); assert.equal((await a('erase', { what: 'delete', mode: 'self', key: K('Ada') })).status, 429, 'even the right one waits'); assert.ok(idOf('Ada') && count('cards', idOf('Ada')));
});
test('asking the owner: withdrawn, declined, asked again and approved', async t => {
  const { who, study, owner, set, idOf, count, dir } = await open(t), a = await who('Ada'), id = idOf('Ada'); await study(a, 'ada'); assert.equal((await set({ resetProgress: 'ask', deleteAccount: 'ask' })).status, 200);
  const ask = what => a('erase', { what, mode: 'ask', key: K('Ada') }), list = async () => (await owner('admin/erasures')).waiting, say = (w, yes) => owner('admin/erasure', { user: w.user, what: w.what, ts: w.ts, do: yes });
  assert.equal((await a('erase', { what: 'delete', mode: 'ask', key: K('no') })).status, 403); assert.deepEqual(await list(), []); assert.equal((await ask('delete')).waiting.status, 'waiting'); const [w] = await list(); assert.deepEqual([w.user, w.name, w.what, w.has], [id, 'Ada', 'delete', (await a('erase')).has]); assert.equal((await owner('admin')).erasures, 1); assert.deepEqual((await ask('delete')).waiting.ts, w.ts, 'asking twice is one request');
  await a('erase/withdraw', { what: 'delete' }); assert.deepEqual(await list(), []); assert.equal((await say(w, 'approve')).status, 404, 'it was withdrawn while the owner was looking'); assert.ok(idOf('Ada'));
  await ask('reset'); const [x] = await list(); assert.equal((await say(x, 'decline')).status, 200); assert.equal((await a('erase')).reset.request.status, 'declined'); assert.equal((await say(x, 'approve')).status, 404); assert.equal(count('reviews', id), 30);
  await ask('reset'); assert.equal((await say((await list())[0], 'approve')).status, 200); assert.equal(count('reviews', id), 0); assert.equal((await a('erase')).reset.request, null);
  await ask('delete'); await set({ deleteAccount: 'off' }); assert.equal((await list()).length, 1, 'still waiting after a change'); assert.equal((await say((await list())[0], 'maybe')).status, 400); assert.equal((await say((await list())[0], 'approve')).status, 200); assert.equal((await a('state')).status, 401); assert.equal(idOf('Ada'), undefined); assert.ok(!readdirSync(dir).includes('backups'), 'no backup was made of someone who asked to go');
  const b = await who('Bo'); for (const p of ['admin/erasures', 'admin']) assert.equal((await b(p)).status, 403); assert.equal((await b('admin/erasure', { user: 1, what: 'delete', ts: 1, do: 'approve' })).status, 403); assert.ok(!/Ada/.test(JSON.stringify(recentLog()))); assert.ok(recentLog().some(l => /approved a request to delete an account/.test(l.text)));
});
test('the server keeps to the owner\'s choice, whatever the page says', async t => {
  const { who, set, idOf, owner } = await open(t), a = await who('Ada'), go = (what, mode) => a('erase', { what, mode, key: K('Ada') });
  await set({ deleteAccount: 'off' }); for (const m of ['self', 'ask', 'off', undefined]) { const r = await go('delete', m); assert.deepEqual([r.status, r.changed], [403, true]); } assert.ok(idOf('Ada')); assert.equal((await a('erase')).delete.mode, 'off'); assert.equal((await go('reset', 'self')).done, true, 'the two are separate');
  await set({ deleteAccount: 'ask' }); let r = await go('delete', 'self'); assert.deepEqual([r.status, r.changed], [409, true]); assert.equal((await a('erase')).delete.request, null); await set({ deleteAccount: 'self' }); r = await go('delete', 'ask'); assert.equal(r.status, 409); assert.ok(idOf('Ada'), 'they were told the owner would decide');
  const [mid] = await Promise.all([go('delete', 'self'), set({ deleteAccount: 'off' })]); assert.ok(mid.gone || mid.changed); await set({ deleteAccount: 'nonsense' }); assert.equal((await owner('admin')).deleteAccount, 'off');
});
test('a server is never left without its owner', async t => {
  const { who, owner, set, idOf } = await open(t), go = what => owner('erase', { what, mode: 'self', key: K('Owner') }); await who('Ada'); await set({ resetProgress: 'off', deleteAccount: 'self' }); let see = await owner('erase'); assert.deepEqual([see.reset.mode, see.delete.mode], ['self', 'owner']);
  assert.equal((await go('delete')).status, 403); assert.ok(idOf('Owner')); assert.equal((await go('reset')).done, true); assert.equal((await (await who('Ada', 'login'))('erase')).reset.mode, 'off');
});
test('in the desktop app, the only person there can erase it all', async t => {
  process.env.KAKUEKI_DESKTOP = '1'; t.after(() => { delete process.env.KAKUEKI_DESKTOP; }); const { who, owner, dir } = await open(t), b = await who('Zephyrine'), go = () => owner('erase', { what: 'delete', mode: 'self', key: K('Owner') }); await owner('admin/backup', { do: 'make' }); assert.equal((await go()).status, 403, 'someone else is there');
  await b('erase', { what: 'delete', mode: 'self', key: K('Zephyrine') }); assert.equal((await owner('erase')).wipes, true); assert.ok((await go()).gone); assert.deepEqual(readdirSync(join(dir, 'backups')), []); assert.deepEqual(everywhere(dir, 'Zephyrine'), []); assert.deepEqual(everywhere(dir, 'Owner', /course/), []); // the course has that word too
  assert.equal((await owner('status')).needsSetup, true);
});
test('someone brought back from a backup doesn\'t get what was undone added again', async t => {
  const { who, owner, study, count, idOf, words } = await open(t), a = await who('Ada'); await study(a, 'ada'); const id = idOf('Ada'), { name } = await owner('admin/backup', { do: 'make' }), one = x => ({ reviews: [{ id: x, item: words[0], skill: 'recognise', rating: 3, ts: Date.now() }], day: today, zone: 0 });
  const old = (await a('state')).era; assert.equal((await a('reviews', { ...one('undone'), era: old })).status, 200); assert.equal((await owner('admin/backup', { do: 'bring-back', name, id })).status, 200); assert.equal(count('reviews', id), 30);
  for (const e of [{ era: old }, {}]) { const r = await a('reviews', { ...one('undone'), ...e }); assert.deepEqual([r.status, r.reset], [409, true]); } const { era } = await a('state'); assert.notEqual(era, old); assert.equal((await a('reviews', { ...one('new'), era })).status, 200);
  await a('erase', { what: 'delete', mode: 'self', key: K('Ada') }); const back = await owner('admin/backup', { do: 'bring-back', name, id }); assert.equal(back.back, true); const b = await who('Ada', 'login'), now = (await b('state')).era; assert.ok(![old, era].includes(now)); assert.equal((await b('reviews', { ...one('late'), era })).status, 409); assert.equal(count('reviews', back.id), 30);
});
test('with parental controls, the PIN is needed as well as the password', async t => {
  const { who, study, count, idOf, app, set } = await open(t), a = await who('Kid'), id = idOf('Kid'), PIN = K('pin'); await study(a, 'kid'); const ask = (what, key = K('Kid'), mode = 'self') => a('erase', { what, mode, key }), row = () => app.db.prepare('SELECT era, era_why FROM users WHERE id=?').get(id), was = row().era;
  assert.equal((await a('controls/on', { salt: K('s').slice(0, 32), key: PIN, recovery: K('code'), locks: [], most: null })).status, 200); await a('controls/close', {});
  for (const what of ['reset', 'delete']) { const r = await ask(what); assert.deepEqual([r.status, r.need, r.lock], [423, 'pin', what]); } assert.equal(count('reviews', id), 30, 'the right password isn\'t enough');
  await a('controls/open', { key: PIN }); assert.equal((await ask('reset', K('wrong'))).status, 403, 'and neither is the PIN'); assert.equal(count('reviews', id), 30); assert.equal((await ask('reset')).done, true); assert.equal(count('reviews', id), 0); assert.equal(count('controls', id), 1, 'a reset isn\'t a way around them'); assert.equal(row().era_why, 'reset');
  assert.equal((await a('controls/close', { era: was })).status, 200, 'the PIN works whatever the page last heard'); await set({ deleteAccount: 'ask' }); assert.equal((await ask('delete', K('Kid'), 'ask')).status, 423, 'asking needs it too'); await set({ deleteAccount: 'self' });
  await a('controls/open', { key: PIN }); assert.ok((await ask('delete')).gone); const b = await who('New'); assert.equal(idOf('New'), id); assert.equal((await b('controls')).on, false, 'the next person with this number has none');
});
// Sounds, looks, and what's been asked about already.
const DEVICE = ['kk-voices', 'kk-mute', 'kk-sfx', 'kk-clock', 'kk-untimed', 'kk-hearing', 'kk-hearing-no', 'kk-hearing-asked', 'kk-keys', 'kk-ime', 'kk-tate', 'kk-scenery', 'kk-tutor', 'kk-motion-note', 'kk-stamp-draft', 'kk-sv-', 'kk-only-ja', 'kk-natural-english', 'kk-offered', 'kk-reminders', 'kk-calm', 'kk-subs', 'kk-anime-auto', 'kk-colours', 'kk-places', 'kk-daily-level', 'kk-food-level', 'kk-ride-level', 'kk-gestures-level', 'kk-manners-level', 'kk-litter-level', 'kk-vending-level'];
test('stamps go with a reset and a deletion, with the pictures nobody else has', async t => {
  const { who, idOf, count, app, dir } = await open(t), db = app.db; assert.deepEqual(undecided(db), []); const a = await who('Ada'), c = await who('Cy'), A = idOf('Ada'), C = idOf('Cy');
  const P = n => K('picture ' + n).slice(0, 32), pic = id => JSON.stringify({ en: 'Given by hand', earn: { when: 'hand' }, design: { shape: 'round', border: 'single', ink: '#B3352B', parts: [], picture: { id } } }), give = (u, id, n) => db.prepare('INSERT INTO stamps VALUES(?,?,1,?)').run(u, id, n && pic(P(n))), has = n => !!db.prepare('SELECT 1 FROM stamp_pictures WHERE id=?').get(P(n));
  const fill = u => { for (const n of ['hers', 'shared', 'design', 'unsaved']) db.prepare('INSERT OR IGNORE INTO stamp_pictures VALUES(?,?,?)').run(P(n), Buffer.from('dots of ' + n), Date.now()); give(u, 'own:aaaaaaaa:aaaaa1', 'hers'); give(u, 'own:aaaaaaaa:aaaaa2', 'shared'); give(u, 'own:bbbbbbbb:bbbbb1', 'design'); give(u, 's:one', null); };
  db.prepare('INSERT INTO stamp_designs VALUES(?,?,1,1)').run('own:bbbbbbbb:bbbbb1', pic(P('design'))); give(C, 'own:aaaaaaaa:aaaaa2', 'shared');
  for (const what of ['reset', 'delete']) { fill(A); await a('erase', { what, mode: 'self', key: K('Ada') }); assert.equal(count('stamps', A), 0, what); assert.deepEqual(['hers', 'shared', 'design', 'unsaved'].map(has), [false, true, true, true], what); assert.deepEqual(everywhere(dir, 'dots of hers'), [], 'the picture itself is gone from the file'); }
  assert.equal(count('stamps', C), 1); assert.equal((await c('state')).status, 200); assert.equal(db.prepare('SELECT count(*) n FROM stamp_designs').get().n, 1);
});
test('everything a browser keeps is either cleared with the person or known to be about the device', () => {
  const at = new URL('../client/', import.meta.url), all = new Set(); for (const f of readdirSync(at).filter(f => f.endsWith('.js'))) { const s = readFileSync(new URL(f, at), 'utf8').replace(/(EventListener|Event|contains)\(\s*'kk-[\w-]*'/g, ''); for (const [, k] of s.matchAll(/['"`](kk-[\w-]*)/g)) all.add(k); }
  const erase = readFileSync(new URL('erase.js', at), 'utf8'), mine = [...erase.match(/const MINE = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]), named = [...erase.match(/\.\.\.\[([^\]]*)\]\.map\(x => `kk-/)[1].matchAll(/'([^']+)'/g)].map(m => `kk-${m[1]}-`);
  assert.deepEqual([...all].filter(k => k !== 'kk-' && !mine.includes(k) && !named.includes(k) && k !== 'kk-draft' && k !== 'kk-graded-' && !DEVICE.includes(k)), [], 'if it belongs to a person, add it to client/erase.js and server/ERASING.md, or else to DEVICE in this test'); for (const k of [...mine, ...named, 'kk-draft:']) assert.ok(DOC.includes('`' + k), k);
  assert.match(erase, /if \(del\) \{ dropDrafts\(name\);/, 'an unpublished lesson goes with the account, and not with a reset'); assert.match(erase, /startsWith\('kk-graded-'\)/); assert.ok(DOC.includes('`kk-graded-')); assert.match(erase, /startsWith\(`kk-draft:\$\{name\.toLowerCase\(\)\}:`\)/);
});
