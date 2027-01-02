// The server page: everything here is for the owner, the first account made. Anything that changes the server also asks for their password again.
import { existsSync, readFileSync, renameSync, statfsSync, writeFileSync, createReadStream, statSync } from 'node:fs';
import { join } from 'node:path';
import { announce, loopback, phoneLink, whereabouts } from './home.js';
import { createBackups } from './backups.js';
import { createBringBack } from './bringback.js';
import { createUpdates, CHANNELS } from './updates.js';
import { recentLog, scrub } from './log.js';
import { MODES } from './erase.js';
import { CAST } from '../client/cast.js';
import { plain as plainText, hasJapanese } from '../client/text.js';

const UNLOCK = 15 * 60000, ISSUES = 'https://github.com/wittywilla/Kakueki/issues/new', RESTART = 75, KINDS = ['problem', 'lesson', 'idea'];
export function createAdmin({ root, dataDir, db, sql, tx, Fail, accounts, erase, lessons, stamps, ownVoice, refresh, course, voice, recordings, listening, extras, held = [], controls, apart, envSignup, github, secure = false, address = () => null }) {
  const backups = createBackups(db, dataDir), bring = createBringBack({ db, tx, Fail, apart }), updates = createUpdates({ root, db, ...github }), file = join(dataDir, 'server.json'), started = Date.now(), unlocked = new Map(); let busy = false;
  const conf = { channel: 'alpha', signup: false, autoBackup: true, home: false, name: '', original: false, ...(existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}) }, save = () => { writeFileSync(file + '.new', JSON.stringify(conf, null, 2)); renameSync(file + '.new', file); };
  const ownerId = () => sql('SELECT min(id) id FROM users').get().id, isOwner = u => !!u && u.id === ownerId();
  const canRestart = () => process.env.KAKUEKI_STARTER === '1' || process.env.KAKUEKI_RESTARTS === '1';
  const restart = () => { setTimeout(() => { try { db.close(); } catch {} process.exit(RESTART); }, 400); };
  const plain = fn => { try { return fn(); } catch (e) { if (e.status) throw e; throw new Fail(400, e.message); } }, later = async fn => { if (busy) throw new Fail(409, 'Kakueki is already working on an update.'); busy = true; try { return await fn(); } catch (e) { throw e.status ? e : new Fail(400, e.message); } finally { busy = false; } };
  const person = id => { const u = sql('SELECT id,name FROM users WHERE id=?').get(+id || 0); if (!u) throw new Fail(404, 'No such account.'); if (isOwner(u)) throw new Fail(400, 'The owner\'s account can\'t be changed here.'); return u; };
  const report = r => ({ id: r.id, ts: r.ts, kind: r.kind, text: r.text, logs: r.logs, status: r.status, name: r.name });
  const report1 = id => { const r = sql('SELECT r.*, u.name FROM reports r LEFT JOIN users u ON u.id=r.user WHERE r.id=?').get(+id || 0); if (!r) throw new Fail(404, 'That report is gone.'); return r; };

  const slowly = async fn => { try { return await fn(); } catch (e) { if (e.status) throw e; throw new Fail(400, e.message); } }, known1 = f => { lessons.get(String(f || '')); return String(f); };
  // Each voice by the characters who already speak with it, in the order they're listed in talk-people.txt.
  const speakers = () => { const people = Object.values(lessons.course()?.spoken.people || {}); return Object.entries(CAST).map(([id, [, name]]) => ({ id, names: people.filter(p => p.voice === id).map(p => p.en).slice(0, 4), credit: 'VOICEVOX:' + name })); };
  // "open" routes only need the owner to be signed in. The rest need the password from the last 15 minutes too.
  let known = null; // what kakueki.local is up to
  const open = {
    ...stamps.open,
    'GET /api/admin/nearby': async () => ({ link: await phoneLink({ host: address()?.address, secure }), name: known?.name || null, listening: !loopback(address()?.address) }),
    'GET /api/admin': ({ token, user }) => {
      let free = null; try { const s = statfsSync(dataDir); free = s.bavail * s.bsize; } catch {}
      return {
        look: JSON.parse(user.settings).serverLook === 'plain' ? 'plain' : 'kawaii', unlocked: (unlocked.get(token) || 0) > Date.now(), version: updates.version, commit: updates.commit?.slice(0, 7) || null, started, node: process.version, system: `${process.platform} ${process.arch}`, free, canRestart: canRestart(), net: whereabouts(),
        channel: conf.channel, channels: CHANNELS, updateBlocked: updates.blocked(), canGoBack: updates.canGoBack(), signup: conf.signup || envSignup, envSignup, autoBackup: conf.autoBackup, home: conf.home, name: conf.name, original: conf.original, secure,
        course: course(), lessons: lessons.list(), designs: sql('SELECT count(*) n FROM stamp_designs').get().n, own: lessons.own(), backups: backups.list(), log: recentLog(150), voices: null,
        ...erase.modes(), erasures: erase.count(),
        reports: sql("SELECT count(*) n FROM reports WHERE status='open'").get().n,
        users: sql('SELECT u.id, u.name, u.created, (SELECT max(ts) FROM reviews WHERE user=u.id) last FROM users u ORDER BY u.id').all().map((u, i) => ({ ...u, owner: i === 0, controls: controls.summary(u.id) })),
      };
    },
    'GET /api/admin/voice': async () => ({ voices: (await voice.list()).filter(v => !v.recorded).length, recorded: recordings.status(), extras: extras.status(), held, speech: await voice.hears(), setUp: voice.setUp }),
    // Fetching the recorded voice from GitHub. It's checked against the fingerprint this version expects.
    'POST /api/admin/get-listening': () => { if (!listening.download()) throw new Fail(400, 'This version doesn\'t have that download.'); return listening.status(); },
    'POST /api/admin/get-extra': ({ body }) => { if (!extras.download(String(body.part))) throw new Fail(400, 'That download isn\'t available for this computer.'); return { extras: extras.status() }; },
    'POST /api/admin/get-voice': () => { if (!recordings.download()) throw new Fail(400, 'This version doesn\'t have a voice to download.'); return recordings.status(); },
    'GET /api/admin/lesson': ({ url }) => plain(() => lessons.get(url.searchParams.get('file') || '')),
    // Every lesson of ours, with what the owner changed, switched off or still has to choose after an update. With ?key=, one lesson beside its original.
    'GET /api/admin/lessons': ({ url }) => plain(() => { const k = url.searchParams.get('key'); return k ? lessons.compare(k) : lessons.layer(); }),
    'GET /api/admin/lesson-find': ({ url }) => plain(() => lessons.find(url.searchParams.get('q'))),
    // Tries a lesson without saving it, and says which of its lines nobody has recorded.
    'POST /api/admin/lesson-check': async ({ body }) => {
      const r = plain(() => lessons.try(String(body.file || ''), String(body.text ?? ''))); if (!r.stop) return r; const said = new Map(), put = (t, who) => { t = plainText(t); if (hasJapanese(t)) said.set(t + who, [t, who]); };
      for (const i of r.items) { put(i.word || ''); for (const e of i.examples || []) put(e.jp); } for (const t of r.talks) for (const l of t.lines) put(l.jp, r.people?.[l.who]); for (const j of r.journeys) for (const s of Object.values(j.scenes)) for (const x of s.steps) for (const l of x.choices || [x]) if (l.jp) put(l.jp);
      const missing = [...said.values()].filter(([t, who]) => !recordings.has(t, null, who)).map(x => x[0]); return { ...r, voice: { installed: recordings.ready(), any: (await voice.list()).some(v => !v.recorded), lines: said.size, missing: missing.length, some: missing.slice(0, 30) } };
    },
    // The recordings of a lesson. POST looks at a draft, which is sent along. Neither changes anything.
    'GET /api/admin/lesson-voice': async ({ url }) => slowly(() => (url.searchParams.get('pack') ? ownVoice.pack(known1(url.searchParams.get('file'))) : ownVoice.look(known1(url.searchParams.get('file'))))),
    'POST /api/admin/lesson-voice-look': async ({ body }) => slowly(async () => (body.pack ? ownVoice.pack(known1(body.file), body.text) : { ...(body.key ? await ownVoice.melody(known1(body.file), body.text, body.key) : await ownVoice.look(known1(body.file), body.text)), speakers: speakers() })),
    'GET /api/admin/lesson-clip': ({ url, res }) => { const c = ownVoice.clip(known1(url.searchParams.get('file')), url.searchParams.get('key')); if (!c) throw new Fail(404, 'There\'s no recording of this yet.'); res.writeHead(200, { 'Content-Type': c.type, 'Content-Length': c.body.length, 'Cache-Control': 'private, no-store' }); res.end(c.body); },
    'GET /api/admin/reports': () => ({ reports: sql('SELECT r.*, u.name FROM reports r LEFT JOIN users u ON u.id=r.user ORDER BY r.status DESC, r.ts DESC LIMIT 200').all().map(report) }),
    'GET /api/admin/erasures': () => ({ waiting: erase.waiting() }),
    // Nothing is sent from here. The owner gets the text to edit, and GitHub's own page to post it from.
    'GET /api/admin/issue': ({ url }) => { const r = report1(url.searchParams.get('id')), near = recentLog().filter(l => l.level !== 'info' && Math.abs(l.ts - r.ts) < 30 * 60000).slice(-30); return { url: ISSUES, title: scrub(r.text).split('\n')[0].slice(0, 80), text: scrub(r.text), logs: scrub(r.logs || ''), server: near.map(l => `${new Date(l.ts).toISOString().slice(11, 19)} ${l.text}`).join('\n'), version: `Kakueki ${updates.version}${updates.commit ? ` (${updates.commit.slice(0, 7)})` : ''}, ${process.platform} ${process.arch}, Node ${process.version}` }; },
    'POST /api/admin/report': ({ body }) => { const r = report1(body.id); if (body.remove) sql('DELETE FROM reports WHERE id=?').run(r.id); else sql('UPDATE reports SET status=? WHERE id=?').run(body.done ? 'done' : 'open', r.id); return { ok: true }; },
    'POST /api/admin/check-update': async () => later(() => updates.check(conf.channel)),
    'POST /api/admin/unlock': async ({ body, user, token, req }) => {
      accounts.need(body, 'key'); await accounts.confirm(user, body.key, req);
      for (const [k, t] of unlocked) if (t < Date.now()) unlocked.delete(k); unlocked.set(token, Date.now() + UNLOCK); return { ok: true };
    },
  };
  const locked = {
    ...stamps.locked,
    'POST /api/admin/erasure': ({ body }) => erase.decide(body),
    'POST /api/admin/settings': ({ body }) => { if (CHANNELS.includes(body.channel)) conf.channel = body.channel; if (typeof body.name === 'string') conf.name = body.name.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 40); for (const k of ['signup', 'autoBackup', 'home', 'original']) if (typeof body[k] === 'boolean') conf[k] = body[k]; for (const k of ['resetProgress', 'deleteAccount']) if (MODES.includes(body[k]) && body[k] !== erase.modes()[k]) { conf[k] = body[k]; console.log(`The owner changed how people ${k === 'resetProgress' ? 'reset their progress' : 'delete their account'}: ${{ self: 'they do it themselves', ask: 'they ask first', off: 'it\'s off' }[body[k]]}.`); } save(); return { ok: true }; },
    'POST /api/admin/lesson': ({ body }) => plain(() => { const r = body.do === 'undo' ? lessons.undo(String(body.file || '')) : body.do === 'reset' ? lessons.reset(String(body.file || '')) : lessons.save(String(body.file || ''), String(body.text ?? ''), body.hash, body.keep === true, body.moves); refresh(); return r; }),
    'POST /api/admin/lessons': ({ body }) => plain(() => {
      const k = String(body.key || ''), does = { off: () => lessons.switch(k, false), on: () => lessons.switch(k, true), restore: () => lessons.restore(k), back: () => lessons.bringBack(body.id), choose: () => lessons.choose(String(body.file || ''), Number.isInteger(body.n) ? body.n : null, body.pick, body.hash), seen: () => lessons.seenNews() };
      if (!Object.hasOwn(does, body.do)) throw new Fail(400, 'Nothing to do.'); const r = does[body.do](); refresh(); return r;
    }),
    'POST /api/admin/lesson-voice': async ({ body }) => slowly(async () => {
      const f = known1(body.file), does = { make: () => ownVoice.start(f, body.text), stop: () => ownVoice.stop(), cast: () => ownVoice.cast(f, body.who, body.with), fix: () => ownVoice.fix(f, body.text, String(body.key || ''), body), take: () => ownVoice.take(f, body.text, body.clip), done: () => { ownVoice.settled(); return { ok: true }; } };
      if (!Object.hasOwn(does, body.do)) throw new Fail(400, 'Nothing to do.'); return does[body.do]();
    }),
    'POST /api/admin/install-update': async () => later(async () => { const u = await updates.prepare(conf.channel); backups.make('before-update'); restart(); return { version: u.version }; }),
    'POST /api/admin/go-back': () => { if (!updates.canGoBack()) throw new Fail(400, 'There\'s no earlier version to go back to.'); backups.make('before-update'); updates.goBack(); restart(); return { ok: true }; },
    'POST /api/admin/restart': () => { if (!canRestart()) throw new Fail(400, 'Kakueki can\'t restart itself here. Stop it and start it again.'); restart(); return { ok: true }; },
    'POST /api/admin/backup': ({ body }) => {
      if (body.do === 'make') return { name: backups.make() };
      if (body.do === 'remove') { if (!backups.remove(body.name)) throw new Fail(404, 'That backup is gone.'); return { ok: true }; }
      if (body.do === 'people' || body.do === 'bring-back') {
        const p = backups.path(body.name); if (!p) throw new Fail(404, 'That backup is gone.'); if (body.do === 'people') return { people: bring.people(p) };
        return bring.bring(p, body.id, () => backups.make('before-return'));
      }
      if (!canRestart()) throw new Fail(400, 'Restoring needs a restart, and Kakueki can\'t restart itself here. The install guide shows how to restore by hand.');
      if (!backups.restore(body.name)) throw new Fail(400, 'That backup is missing or damaged, so nothing was changed.'); restart(); return { ok: true };
    },
    'GET /api/admin/backup': ({ url, res }) => { const p = backups.path(url.searchParams.get('name')); if (!p) throw new Fail(404, 'That backup is gone.'); res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': statSync(p).size, 'Content-Disposition': `attachment; filename="kakueki-${url.searchParams.get('name')}"` }); createReadStream(p).pipe(res); },
    'POST /api/admin/user': async ({ body }) => {
      const u = person(body.id);
      if (body.do === 'remove') { backups.make('before-removal'); erase.remove(u); console.log('The owner removed an account.'); return { ok: true }; }
      // The owner gets a one-time code to pass on, never a password. Whoever has it picks a new one on their own device.
      return { code: await accounts.giveReset(u.id) };
    },
  };
  // Parental controls for anyone here, the owner too: with their password they can always put a forgotten PIN right.
  locked['POST /api/admin/controls'] = ({ body }) => { const u = sql('SELECT id FROM users WHERE id=?').get(+body.id || 0); if (!u) throw new Fail(404, 'No such account.'); return controls.owner(u.id, body); };
  // On an account with controls, the rest of this page needs the PIN as well.
  const FREELY = new Set(['GET /api/admin', 'GET /api/admin/nearby', 'GET /api/admin/voice', 'POST /api/admin/unlock', 'POST /api/admin/controls']);
  const addReport = ({ user, body }) => {
    const text = String(body.text || '').trim().slice(0, 4000), logs = String(body.logs || '').slice(0, 8000), kind = KINDS.includes(body.kind) ? body.kind : 'problem'; if (text.length < 5) throw new Fail(400, 'Tell us a little about what happened.');
    if (sql('SELECT count(*) n FROM reports WHERE user=? AND ts>?').get(user.id, Date.now() - 86400000).n >= 20) throw new Fail(429, 'That\'s a lot of reports for one day. Try again tomorrow.');
    sql("INSERT INTO reports(user,ts,kind,text,logs,status) VALUES(?,?,?,?,?,'open')").run(user.id, Date.now(), kind, text, scrub(logs)); return { ok: true };
  };
  const tick = () => { try { if (conf.autoBackup && ownerId()) backups.daily(); } catch (e) { console.error('The daily backup failed: ' + e.message); } };
  return {
    isOwner, addReport, conf: () => conf, backups: backups.list, dropBackups: () => { for (const b of backups.list()) backups.remove(b.name); }, daily: () => conf.autoBackup, name: () => conf.name, original: () => conf.original,
    // The desktop app only ever answers on its own computer. Elsewhere, the owner can let the home network in from the server page. A trial run of an update never does.
    host: asked => (process.env.KAKUEKI_DESKTOP === '1' ? '127.0.0.1' : conf.home && !secure && process.env.KAKUEKI_STARTER !== '' && (!asked || loopback(asked)) ? '0.0.0.0' : asked || '127.0.0.1'),
    greet: async () => { if (process.env.KAKUEKI_DESKTOP === '1' || process.env.KAKUEKI_STARTER === '' || (loopback(address()?.address) && !secure)) return; known = await announce(); if (known) console.log(`Devices at home can use the name ${known.name}`); }, signup: () => envSignup || conf.signup, start: () => { tick(); setInterval(tick, 3600000).unref(); },
    handler(key, user, token) {
      const fn = open[key] || locked[key]; if (!fn) return null; if (!isOwner(user)) throw new Fail(403, 'Only the server\'s owner can do that.'); if (!FREELY.has(key)) controls.need(user, token, 'server');
      if (locked[key] && !((unlocked.get(token) || 0) > Date.now())) throw new Fail(423, 'Enter your password to make changes.'); return fn;
    },
  };
}
