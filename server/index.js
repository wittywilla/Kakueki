import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync, realpathSync, writeFileSync, renameSync, watch } from 'node:fs';
import { join, dirname, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { openDb } from './db.js';
import { loadContent, pack, CONTENT, LEVELS } from './content.js';
import { problems, readMoves, applyMoves, spokenIds } from './course.js';
import { review } from './fsrs.js';
import { progress } from './progress.js';
import { findAll, startEngines } from './engines.js'; import { createExtras } from './extras.js';
import { createVoice } from './voice.js';
import { createRecordings } from './recordings.js';
import { createListening } from './listening.js';
import { pipeline } from 'node:stream/promises';
import { createAdmin } from './admin.js';
import { createAccounts } from './accounts.js';
import { createLessons } from './lessons.js';
import { finishRestore } from './backups.js';
import { keepLog } from './log.js';
import { grade, strip, practice, paperInfo, TESTS, spoken, draw, gradedInfo, begin, keep, sheetOf, mark, brief, lookBack, seenIn, standings } from './exam.js';
import { MANGA } from '../client/manga-data.js';
import { QUESTS } from '../client/quests.js';
import { SHOP, EARN, MILESTONES, GOAL, GOAL_POINTS } from '../client/shop.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), CLIENT = join(ROOT, 'client');
const VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version, DAY = 86400000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' };
// 'wasm-unsafe-eval' lets the speech model run. It doesn't allow any other kind of eval.
const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
class Fail extends Error { constructor(status, msg) { super(msg); this.status = status; } }

const LISTENING = JSON.parse(readFileSync(join(ROOT, 'server/listening.json'), 'utf8'));
const EXTRAS = JSON.parse(readFileSync(join(ROOT, 'server/extras.json'), 'utf8'));
const VOICE_FILE = (f => existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null)(join(ROOT, 'server/voice-file.json'));
export function createApp({ dataDir = join(ROOT, 'data'), allowSignup = false, secureCookie = false, ttsUrl = '', sttUrl = '', contentDir = CONTENT, watchContent = false, github, voiceFile = VOICE_FILE, listeningSpec = LISTENING, extrasSpec = EXTRAS, held = [] } = {}) {
  if (dataDir !== ':memory:' && finishRestore(dataDir)) console.log('The backup is restored.');
  const listening = createListening({ dirs: [join(dataDir, 'listening'), join(ROOT, 'voice/listening')], spec: listeningSpec });
  const extras = createExtras({ dir: join(dataDir, 'engines'), spec: extrasSpec });
  const recordings = createRecordings({ dirs: [join(dataDir, 'recordings'), join(ROOT, 'voice')], file: voiceFile }), voice = createVoice({ ttsUrl: ttsUrl.replace(/\/$/, ''), sttUrl: sttUrl.replace(/\/$/, ''), dataDir, recordings });
  const db = openDb(dataDir), saved = join(dataDir, 'last-good-course.json'); const lessons = dataDir === ':memory:' ? null : createLessons(dataDir, contentDir); let content, gz, moves = new Map(), courseError = null;
  // A course edit goes live only if it is sound. Otherwise the last good course stays up, so a typo can never stop anyone studying.
  function refresh() {
    try {
      const dir = lessons ? lessons.dir() : contentDir, m = readMoves(dir), c = loadContent(dataDir, dir), bad = problems(c, m); if (bad.length) throw new Error(bad.slice(0, 3).join('. ') + (bad.length > 3 ? `. And ${bad.length - 3} more.` : '.'));
      courseError = null; if (content?.etag === c.etag) return; const n = applyMoves(db, m, dataDir); if (n) console.log(`Carried progress over for ${n} renamed course ${n === 1 ? 'entry' : 'entries'}.`);
      content = c; moves = m; gz = gzipSync(c.json); if (dataDir !== ':memory:') { const { json, etag, byId, exams, ...pub } = c; writeFileSync(saved + '.new', JSON.stringify({ pub, exams })); renameSync(saved + '.new', saved); }
    } catch (e) {
      courseError = e.message; console.error('Course not updated: ' + e.message + '\nStill using the last good course. Run "npm run course -- check" for details.');
      if (!content) { if (!existsSync(saved)) throw e; const { pub, exams } = JSON.parse(readFileSync(saved, 'utf8')); content = pack(pub, exams); gz = gzipSync(content.json); }
    }
  }
  refresh();
  let timer; const watcher = watchContent ? watch(contentDir, { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(refresh, 800); }) : null; watcher?.unref();
  const strokeFile = [join(dataDir, 'strokes.json'), join(ROOT, 'third_party/kanjivg/strokes.json')].find(f => existsSync(f)), strokes = strokeFile ? JSON.parse(readFileSync(strokeFile, 'utf8')) : null; // your own import comes first
  const q = {}; const sql = s => (q[s] ??= db.prepare(s));
  const tx = fn => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const digest = t => createHash('sha256').update(t).digest('hex');
  const accounts = createAccounts({ sql, tx, Fail });
  // Browsers share cookies between ports, so the port keeps two copies on one computer from signing each other out.
  const cookie = (res, v, age) => `kakueki_${res.req.socket.localPort}=${v}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${secureCookie ? '; Secure' : ''}`;
  const signIn = (user, res) => {
    const token = randomBytes(32).toString('hex');
    sql('DELETE FROM sessions WHERE expires < ?').run(Date.now());
    sql('INSERT INTO sessions VALUES(?,?,?)').run(digest(token), user, Date.now() + 90 * DAY);
    res.setHeader('Set-Cookie', cookie(res, token, 90 * 86400));
  };
  const tokenOf = req => new RegExp(`(?:^|;\\s*)kakueki_${req.socket.localPort}=([0-9a-f]{64})`).exec(req.headers.cookie || '')?.[1];
  const userOf = req => { const t = tokenOf(req); return t ? sql('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user WHERE s.token=? AND s.expires>?').get(digest(t), Date.now()) : null; };
  const userCount = () => sql('SELECT count(*) n FROM users').get().n;
  const cardsOf = u => sql('SELECT item,skill,s,d,last,due,reps,lapses,rating FROM cards WHERE user=?').all(u);
  const saveCard = (u, item, skill, c) => sql('INSERT INTO cards VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET s=excluded.s,d=excluded.d,last=excluded.last,due=excluded.due,reps=excluded.reps,lapses=excluded.lapses,rating=excluded.rating').run(u, item, skill, c.s, c.d, c.last, c.due, c.reps, c.lapses, c.rating);

  // Points come from work done, right or wrong, so they are worked out from history and can never be lost.
  function wallet(u) {
    const n = s => sql(s).get(u).n || 0, rows = sql('SELECT key, amount FROM wallet WHERE user=? ORDER BY key').all(u);
    const earned = n('SELECT count(*) n FROM reviews WHERE user=?') * EARN.answer + n('SELECT count(*) n FROM journeys WHERE user=?') * EARN.journey + n(`SELECT sum(coalesce(json_extract(result,'$.points'),${EARN.exam})) n FROM exams WHERE user=?`); // a graded test keeps its own points
    return { points: earned + rows.reduce((a, r) => a + r.amount, 0), owned: rows.filter(r => /^(buy|gift):/.test(r.key)).map(r => r.key.split(':')[1]), goals: rows.filter(r => r.key.startsWith('goal:')).map(r => r.key.slice(5)), taps: rows.filter(r => r.key.startsWith('tap:')).map(r => r.key.slice(4)) };
  }
  const goodDay = day => /^\d{4}-\d\d-\d\d$/.test(day) && Math.abs(Date.parse(day + 'T12:00:00Z') - Date.now()) < 1.6 * DAY;
  const credit = (u, key, amount) => sql('INSERT OR IGNORE INTO wallet VALUES(?,?,?,?)').run(u, key, amount, Date.now()).changes;
  // A streak counts days studied, not days in a row on the calendar. A gap is a transfer: the count simply waits.
  function rewards(u) {
    const days = wallet(u).taps.length;
    for (const m of MILESTONES) if (days >= m.days) { credit(u, 'streak:' + m.days, m.points); if (m.gift) credit(u, 'gift:' + m.gift, 0); }
  }
  function state(user) {
    const now = Date.now(), cards = cardsOf(user.id), since = now - 30 * DAY;
    // Real recall: first answers given at least a day after the previous one.
    const seen = sql("SELECT count(*) n, sum(rating>1) ok FROM reviews WHERE user=? AND ts>? AND gap>=1").get(user.id, since);
    return {
      now, user: { name: user.name, owner: !!admin?.isOwner(user), desktop: process.env.KAKUEKI_DESKTOP === '1' }, settings: JSON.parse(user.settings), cards, progress: progress(content, cards, now),
      wallet: wallet(user.id),
      recall: { n: seen.n, ok: seen.ok || 0 },
      reviews: sql('SELECT ts, skill, gap, rating FROM reviews WHERE user=? AND ts>? ORDER BY ts').all(user.id, now - 120 * DAY).map(r => [r.ts, r.gap === null && r.skill === 'recognise' ? 1 : 0, r.rating]),
      journeys: Object.fromEntries(sql('SELECT * FROM journeys WHERE user=?').all(user.id).map(j => [j.id, { best: j.best, total: j.total, times: j.times }])),
      scenes: scenesOf(user.id), courseError,
      writing: Object.fromEntries(sql('SELECT item,stage,clean,tries,ts FROM writing WHERE user=?').all(user.id).map(({ item, ...w }) => [item, w])),
      exams: sql("SELECT id,level,ts,seconds,result FROM exams WHERE user=? AND json_extract(result,'$.graded') IS NULL ORDER BY ts DESC LIMIT 50").all(user.id).map(e => { const r = JSON.parse(e.result); return { id: e.id, level: e.level, ts: e.ts, seconds: e.seconds, right: r.right, count: r.count, estimate: r.estimate, missed: r.detail.filter(d => !d.ok).map(d => d.id) }; }),
      examInfo: Object.fromEntries(LEVELS.map(l => [l, paperInfo(content.exams[l])])), gradedInfo: gradedLengths(),
      graded: standings(LEVELS, sql("SELECT id,level,ts,json_extract(result,'$.graded.grade') grade,json_extract(result,'$.estimate.score') score FROM exams WHERE user=? AND json_extract(result,'$.graded') IS NOT NULL ORDER BY ts,id").all(user.id), sql('SELECT sitting FROM sittings WHERE user=?').all(user.id).map(r => JSON.parse(r.sitting))),
    };
  }

  const admin = lessons && createAdmin({ root: ROOT, dataDir, db, sql, Fail, accounts, lessons, refresh, voice, recordings, listening, extras, held, envSignup: allowSignup, github, secure: secureCookie, address: () => server.address(), course: () => ({ ...content.course.versions.at(-1), error: courseError, items: content.items.length, stops: content.stations.length, stories: content.journeys.length }) });
  // ---- graded tests: the rules are in exam.js ----
  const lengths = new WeakMap(), gradedLengths = () => { if (!lengths.has(content)) lengths.set(content, Object.fromEntries(LEVELS.map(l => [l, gradedInfo(l, content.exams[l])]))); return lengths.get(content); };
  const poolOf = level => { if (!Object.hasOwn(TESTS, String(level)) || !content.exams[level]) throw new Fail(404, 'No questions for that level yet.'); return content.exams[level]; };
  const sittingOf = (u, level) => { const r = sql('SELECT sitting FROM sittings WHERE user=? AND level=?').get(u, level); return r ? JSON.parse(r.sitting) : null; }, putSitting = (u, s) => sql('INSERT INTO sittings VALUES(?,?,?) ON CONFLICT DO UPDATE SET sitting=excluded.sitting').run(u, s.level, JSON.stringify(s));
  const resultsOf = (u, level) => sql('SELECT id,level,ts,seconds,result FROM exams WHERE user=? AND level=? ORDER BY ts,id').all(u, level).map(r => ({ ...r, result: JSON.parse(r.result) }));
  // An engine can say anything. Without one, a question has to be recorded from start to end.
  const canPlay = async () => { const any = (await voice.list()).some(v => !v.recorded); return q => spoken(q).every(([text, who]) => text.length <= 400 && (any || recordings.has(text, '', who))); };
  const GONE = 'That test isn\'t open any more. It may have been finished or replaced on another device.';
  const canJoin = () => admin?.signup() ?? allowSignup;
  const scenesOf = id => { const o = {}; for (const r of sql('SELECT id,ending,times FROM scenes WHERE user=?').all(id)) (o[r.id] ??= {})[r.ending] = r.times; return o; };
  const routes = {
    'GET /api/status': ({ user }) => ({ user: user ? { name: user.name } : null, needsSetup: userCount() === 0, signup: canJoin(), ...(process.env.KAKUEKI_DESKTOP === '1' && { desktop: true }), ...(user && { version: VERSION }) }),
    'POST /api/signup': async ({ body, res }) => {
      if (userCount() && !canJoin()) throw new Fail(403, 'This server isn\'t taking new accounts. Its owner can allow them on the server page.');
      const name = String(body.name || '').trim(); if (!name || name.length > 40) throw new Fail(400, 'Pick a name that\'s 40 characters or shorter.');
      if (sql('SELECT 1 FROM users WHERE name=?').get(name)) throw new Fail(409, 'Someone\'s already using that name.');
      const a = await accounts.create(name, body);
      if (userCount() && !canJoin()) throw new Fail(403, 'This server already has an account.');
      if (sql('SELECT 1 FROM users WHERE name=?').get(name)) throw new Fail(409, 'Someone\'s already using that name.');
      const { lastInsertRowid } = sql('INSERT INTO users(name,pass,salt,recovery,created) VALUES(?,?,?,?,?)').run(name, a.pass, a.salt, a.recovery, Date.now());
      sql('UPDATE users SET settings=? WHERE id=?').run(JSON.stringify({ course: content.course.version }), Number(lastInsertRowid)); signIn(Number(lastInsertRowid), res); return { ok: true };
    },
    'POST /api/salt': ({ body }) => accounts.salt(body),
    'POST /api/login': async ({ body, req, res }) => { const u = await accounts.login(body, req); signIn(u.id, res); return { ok: true }; },
    'POST /api/recover': async ({ body, req, res }) => { const u = await accounts.recover(body, req); signIn(u.id, res); return { ok: true }; },
    'POST /api/password': async ({ user, body, req, token }) => { await accounts.change(user, body, req, token); return { ok: true }; },
    'POST /api/recovery-code': async ({ user, body, req }) => { await accounts.newRecovery(user, body, req); return { ok: true }; },
    'POST /api/logout': ({ req, res }) => { const t = tokenOf(req); if (t) sql('DELETE FROM sessions WHERE token=?').run(digest(t)); res.setHeader('Set-Cookie', cookie(res, '', 0)); return { ok: true }; },
    'GET /api/state': ({ user }) => state(user),
    'POST /api/reviews': ({ user, body }) => {
      if (!Array.isArray(body.reviews) || body.reviews.length > 2000) throw new Fail(400, 'Expected a list of reviews.');
      const target = Math.min(0.97, Math.max(0.75, +JSON.parse(user.settings).retention || 0.9)), now = Date.now(), out = new Map();
      tx(() => {
        for (const r of [...body.reviews].sort((a, b) => a.ts - b.ts)) {
          if (r && moves.has(r.item)) r.item = moves.get(r.item); // answered offline before a rename
          if (!content.byId.has(r.item) || !['recognise', 'produce'].includes(r.skill) || ![1, 2, 3, 4].includes(r.rating) || typeof r.id !== 'string' || r.id.length > 64) continue;
          if (sql('SELECT 1 FROM reviews WHERE user=? AND id=?').get(user.id, r.id)) continue; // already saved: retried offline answer
          const card = sql('SELECT * FROM cards WHERE user=? AND item=? AND skill=?').get(user.id, r.item, r.skill);
          let ts = Math.min(now, Number.isFinite(r.ts) ? r.ts : now); if (card) ts = Math.max(ts, card.last);
          const next = review(card, r.rating, ts, target);
          sql('INSERT INTO reviews VALUES(?,?,?,?,?,?,?,?)').run(r.id, user.id, r.item, r.skill, r.rating, ts, card ? (ts - card.last) / DAY : null, String(r.source || '').slice(0, 20));
          saveCard(user.id, r.item, r.skill, next); out.set(r.item + r.skill, { item: r.item, skill: r.skill, ...next });
        }
      });
      if (goodDay(body.day) && typeof body.zone === 'number' && Math.abs(body.zone) <= 900) {
        // Studying counts as tapping in, and meeting the daily goal pays a bonus.
        const start = Date.parse(body.day + 'T00:00:00Z') + body.zone * 60000;
        if (out.size) tx(() => { credit(user.id, 'tap:' + body.day, EARN.tap); rewards(user.id); if (sql('SELECT count(*) n FROM reviews WHERE user=? AND ts>=? AND ts<?').get(user.id, start, start + DAY).n >= GOAL) credit(user.id, 'goal:' + body.day, GOAL_POINTS); });
      }
      return { cards: [...out.values()], wallet: wallet(user.id), progress: progress(content, cardsOf(user.id), now) };
    },
    // "I already know this": start with a month-long memory that the first review will confirm or correct.
    'POST /api/known': ({ user, body }) => {
      // Large batches are spread over more weeks, so placing someone at N3 does not bury them in reviews.
      const now = Date.now(), days = Math.max(17, Math.min(120, (body.of || body.items?.length || 0) / 20)); let n = 0;
      tx(() => { for (const id of (body.items || []).slice(0, 5000)) if (content.byId.has(id) && !sql("SELECT 1 FROM cards WHERE user=? AND item=? AND skill='recognise'").get(user.id, id)) { saveCard(user.id, id, 'recognise', { s: 20, d: 5, last: now, due: Math.round(now + (3 + Math.random() * days) * DAY), reps: 1, lapses: 0, rating: 3 }); n++; } });
      return { added: n };
    },
    'POST /api/tap': ({ user, body }) => {
      if (!goodDay(body.day)) throw new Fail(400, 'That is not today.');
      tx(() => { credit(user.id, 'tap:' + body.day, EARN.tap); rewards(user.id); }); return wallet(user.id);
    },
    // Each row is the learner's current state for one character, so the newest one wins.
    'POST /api/writing': ({ user, body }) => {
      const now = Date.now(), int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
      tx(() => {
        for (const r of (Array.isArray(body.rows) ? body.rows : []).slice(0, 5000)) if (r && ['kana', 'kanji'].includes(content.byId.get(r.item)?.kind) && int(r.stage, 3) && int(r.clean, 99) && int(r.tries, 1e6) && Number.isFinite(r.ts))
          sql('INSERT INTO writing VALUES(?,?,?,?,?,?) ON CONFLICT DO UPDATE SET stage=excluded.stage, clean=excluded.clean, tries=excluded.tries, ts=excluded.ts WHERE excluded.ts>=writing.ts').run(user.id, r.item, r.stage, r.clean, r.tries, Math.min(now, Math.round(r.ts)));
        if (body.rows?.length && goodDay(body.day)) { credit(user.id, 'tap:' + body.day, EARN.tap); rewards(user.id); }
      });
      return { wallet: wallet(user.id) };
    },
    'POST /api/scenes': ({ user, body }) => {
      const q = QUESTS.find(x => x.id === body.id) || (spokenIds(content).includes(body.id) && { id: body.id, endings: { done: 1 } }) || MANGA.filter(m => m.id === body.id).map(m => ({ id: m.id, endings: m.pick ? Object.fromEntries(m.pick.options.map(o => [o.end, 1])) : { read: 1 } }))[0]; if (!q || !Object.hasOwn(q.endings, String(body.ending))) throw new Fail(404, 'No such ending.');
      tx(() => {
        sql('INSERT INTO scenes VALUES(?,?,?,1,?) ON CONFLICT DO UPDATE SET times=times+1, last=excluded.last').run(user.id, q.id, body.ending, Date.now());
        credit(user.id, `scene:${q.id}:${body.ending}`, EARN.ending); if (goodDay(body.day)) { credit(user.id, 'tap:' + body.day, EARN.tap); rewards(user.id); }
      });
      return { scenes: scenesOf(user.id), wallet: wallet(user.id) };
    },
    'POST /api/buy': ({ user, body }) => tx(() => {
      const thing = SHOP.find(x => x.id === body.id), w = wallet(user.id); if (!thing) throw new Fail(404, 'That is not in the shop.');
      if (thing.days && !w.owned.includes(thing.id)) throw new Fail(400, `You'll get this after studying for ${thing.days} days.`);
      if (!w.owned.includes(thing.id) && thing.price) { if (w.points < thing.price) throw new Fail(400, `You need ${thing.price - w.points} more points.`); sql('INSERT INTO wallet VALUES(?,?,?,?)').run(user.id, 'buy:' + thing.id, -thing.price, Date.now()); }
      const set = { ...JSON.parse(sql('SELECT settings FROM users WHERE id=?').get(user.id).settings), [thing.type]: thing.id };
      sql('UPDATE users SET settings=? WHERE id=?').run(JSON.stringify(set), user.id); return { wallet: wallet(user.id), settings: set };
    }),
    'POST /api/settings': ({ user, body }) => {
      const cur = JSON.parse(user.settings), ok = { furigana: 'string', course: 'number', courseAsked: 'number', follow: 'string', typing: 'string', speaking: 'string', theme: 'string', romaji: 'boolean', goal: 'number', retention: 'number', vox: 'number', level: 'string', line: 'string', voice: 'string', rate: 'number', kanjiKana: 'boolean', tour: 'boolean' };
      for (const [k, v] of Object.entries(body)) if (ok[k] === typeof v && String(v).length < 200) cur[k] = v;
      sql('UPDATE users SET settings=? WHERE id=?').run(JSON.stringify(cur), user.id); return cur;
    },
    'POST /api/journeys': ({ user, body }) => {
      if (!content.journeys.some(j => j.id === body.id)) throw new Fail(404, 'No such story.');
      const best = Math.max(0, Math.min(99, body.score | 0)), total = Math.max(0, Math.min(99, body.total | 0));
      sql('INSERT INTO journeys VALUES(?,?,?,?,1,?) ON CONFLICT DO UPDATE SET total=CASE WHEN excluded.best*max(journeys.total,1)>=journeys.best*max(excluded.total,1) THEN excluded.total ELSE journeys.total END, best=CASE WHEN excluded.best*max(journeys.total,1)>=journeys.best*max(excluded.total,1) THEN excluded.best ELSE journeys.best END, times=times+1, last=excluded.last').run(user.id, body.id, best, total, Date.now());
      return { ok: true };
    },
    'POST /api/report': ({ user, body }) => { if (!admin) throw new Fail(404, 'Not found.'); return admin.addReport({ user, body }); },
    'GET /api/listening': () => listening.status(),
    'GET /api/voices': async () => ({ voices: await voice.list(), listen: voice.canListen }),
    'GET /api/exam': ({ url }) => {
      const qs = content.exams[url.searchParams.get('level')]; if (!qs) throw new Fail(404, 'No questions for that level yet.');
      return { questions: practice(qs).map(strip) };
    },
    'POST /api/exam': ({ user, body }) => {
      const qs = content.exams[body.level]; if (!qs) throw new Fail(404, 'No questions for that level yet.');
      const ids = new Set(Array.isArray(body.ids) ? body.ids : []), picked = practice(qs).filter(x => ids.has(x.id));
      if (!picked.length) throw new Fail(400, 'No questions were submitted.');
      const result = grade(body.level, picked, body.answers || {});
      sql('INSERT INTO exams(user,level,ts,seconds,result) VALUES(?,?,?,?,?)').run(user.id, body.level, Date.now(), body.seconds | 0, JSON.stringify({ ...result, detail: result.detail.map(({ explain, ...d }) => d) }));
      return result;
    },
    'GET /api/graded': ({ user, url }) => { const level = url.searchParams.get('level'), qs = poolOf(level), s = sittingOf(user.id, level); return { level, going: s && sheetOf(s, qs), past: resultsOf(user.id, level).filter(r => r.result.graded).map(brief) }; },
    'GET /api/graded/result': ({ user, url }) => { const r = sql("SELECT id,level,ts,seconds,result FROM exams WHERE user=? AND id=? AND json_extract(result,'$.graded') IS NOT NULL").get(user.id, +url.searchParams.get('id') || 0); if (!r) throw new Fail(404, 'That result isn\'t here.'); return lookBack({ ...r, result: JSON.parse(r.result) }, poolOf(r.level)); },
    'POST /api/graded/start': async ({ user, body }) => {
      const qs = poolOf(body.level), { level, length } = body; if (!Object.hasOwn(gradedLengths()[level], String(length))) throw new Fail(400, 'There aren\'t enough questions for that yet.'); const hear = body.sound === 'read' ? null : await canPlay();
      return tx(() => { const was = sittingOf(user.id, level), s = begin(body, { id: randomBytes(8).toString('hex'), level, now: Date.now(), was, items: draw(level, length, qs, { hear, seen: seenIn(resultsOf(user.id, level), was) }) }); putSitting(user.id, s); return sheetOf(s, qs); });
    },
    'POST /api/graded/save': ({ user, body }) => tx(() => { const s = sittingOf(user.id, String(body.level)); if (!s || s.id !== body.id) throw new Fail(410, GONE); putSitting(user.id, keep(s, body)); return { ok: true }; }),
    'POST /api/graded/finish': ({ user, body }) => {
      const qs = poolOf(body.level), now = Date.now(); return tx(() => {
        const past = resultsOf(user.id, body.level), done = past.find(r => r.result.graded?.id === body.id); if (body.id && done) return lookBack(done, qs); // sent twice, because the first reply never arrived
        const was = sittingOf(user.id, body.level); if (!was || was.id !== body.id) throw new Fail(410, GONE); const s = keep(was, body); if (!Object.keys(s.answers).length) throw new Fail(400, 'Answer at least one question first.');
        const lately = sql("SELECT sum(json_extract(result,'$.points')) n FROM exams WHERE user=? AND ts>? AND json_extract(result,'$.graded') IS NOT NULL").get(user.id, now - 20 * 3600e3).n || 0, result = mark(s, qs, lately);
        const id = Number(sql('INSERT INTO exams(user,level,ts,seconds,result) VALUES(?,?,?,?,?)').run(user.id, s.level, now, s.spent, JSON.stringify(result)).lastInsertRowid); sql('DELETE FROM sittings WHERE user=? AND level=?').run(user.id, s.level);
        if (goodDay(body.day)) { credit(user.id, 'tap:' + body.day, EARN.tap); rewards(user.id); } return lookBack({ id, level: s.level, ts: now, seconds: s.spent, result }, qs);
      });
    },
    'GET /api/export': ({ user, res }) => {
      res.setHeader('Content-Disposition', 'attachment; filename="kakueki-export.json"');
      return { exported: new Date().toISOString(), settings: JSON.parse(user.settings), cards: cardsOf(user.id), reviews: sql('SELECT id,item,skill,rating,ts,gap,source FROM reviews WHERE user=?').all(user.id), journeys: sql('SELECT id,best,total,times,last FROM journeys WHERE user=?').all(user.id), exams: sql('SELECT level,ts,seconds,result FROM exams WHERE user=?').all(user.id), scenes: scenesOf(user.id), writing: sql('SELECT item,stage,clean,tries,ts FROM writing WHERE user=?').all(user.id) };
    },
  };
  const OPEN = new Set(['GET /api/status', 'POST /api/signup', 'POST /api/salt', 'POST /api/recover', 'POST /api/login', 'POST /api/logout']);

  async function readBody(req) {
    if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Fail(415, 'Send JSON.');
    const parts = []; let n = 0;
    for await (const c of req) { n += c.length; if (n > 2e6) throw new Fail(413, 'Too much data.'); parts.push(c); }
    try { const b = JSON.parse(Buffer.concat(parts).toString() || '{}'); if (b && typeof b === 'object') return b; } catch {}
    throw new Fail(400, 'That was not valid JSON.');
  }
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin'); res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp'); // these two let the speech model use several processor cores
    try {
      const url = new URL(req.url, 'http://x');
      if (url.pathname.startsWith('/api/')) {
        const user = userOf(req), key = `${req.method} ${url.pathname}`;
        if (!user && !OPEN.has(key)) throw new Fail(401, 'Please sign in first.');
        res.setHeader('Cache-Control', 'no-store');
        if (key === 'GET /api/content') {
          res.setHeader('ETag', content.etag); res.setHeader('Cache-Control', 'private, no-cache');
          if (req.headers['if-none-match'] === content.etag) return res.writeHead(304).end();
          return res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' }).end(gz);
        }
        if (key === 'GET /api/tts') {
          const text = url.searchParams.get('text') || '', kana = url.searchParams.get('kana') || '', speed = Math.min(1.6, Math.max(0.5, +url.searchParams.get('speed') || 1));
          if (!text || text.length > 400 || kana.length > 60 || !/^[ァ-ヶー'\/、]*$/.test(kana)) throw new Fail(400, 'Nothing to read out.');
          const said = await voice.speak({ text, kana, role: url.searchParams.get('role'), voice: +url.searchParams.get('voice'), speed: Math.round(speed * 100) / 100 }).catch(e => { throw new Fail(e.status || 502, e.status === 404 ? 'There\'s no recording of this yet.' : 'The voice engine isn\'t responding.'); });
          const n = said.body.length, want = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''), head = { 'Content-Type': said.type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=2592000' }; // Safari only plays sound from servers that can send part of a file
          if (!want || (!want[1] && !want[2])) return res.writeHead(200, { ...head, 'Content-Length': n }).end(said.body);
          const from = want[1] ? +want[1] : Math.max(0, n - want[2]), to = want[1] && want[2] ? Math.min(+want[2], n - 1) : n - 1; if (from > to) return res.writeHead(416, { 'Content-Range': `bytes */${n}` }).end();
          return res.writeHead(206, { ...head, 'Content-Length': to - from + 1, 'Content-Range': `bytes ${from}-${to}/${n}` }).end(said.body.subarray(from, to + 1));
        }
        if (req.method === 'GET' && url.pathname.startsWith('/api/listening/')) {
          const f = listening.open(url.pathname.slice(15)); if (!f) throw new Fail(404, 'That isn\'t on this server yet.');
          res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': f.bytes, 'Cache-Control': 'private, no-store' }); return await pipeline(f.stream, res).catch(() => res.destroy()); // they left before it finished
        }
        if (key === 'POST /api/listen') {
          if (!/^audio\/wav/.test(req.headers['content-type'] || '')) throw new Fail(415, 'Send a WAV recording.');
          const parts = []; let n = 0; for await (const c of req) { n += c.length; if (n > 3e6) throw new Fail(413, 'That recording is too long.'); parts.push(c); }
          const heard = await voice.listen(Buffer.concat(parts)).catch(e => { throw new Fail(e.status || 502, 'Speech recognition isn\'t responding.'); });
          return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ heard }));
        }
        const token = tokenOf(req), fn = routes[key] || admin?.handler(key, user, token && digest(token)); if (!fn) throw new Fail(404, 'Not found.');
        const body = req.method === 'POST' ? await readBody(req) : {};
        const result = await fn({ req, res, url, user, body, token: token && digest(token) }); if (res.headersSent) return; const out = JSON.stringify(result);
        return res.writeHead(200, { 'Content-Type': 'application/json' }).end(out);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new Fail(405, 'Not allowed.');
      const set = /^\/strokes\/(hiragana|katakana|N[1-5])\.json$/.exec(url.pathname)?.[1];
      if (set) {
        if (!strokes) throw new Fail(404, 'The stroke data isn\'t installed yet.');
        const out = {}; for (const i of content.items) if ((i.kind === 'kana' ? i.script : i.kind === 'kanji' && i.level) === set && strokes.strokes[i.char]) out[i.char] = strokes.strokes[i.char];
        return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' }).end(JSON.stringify({ credit: strokes.credit, strokes: out }));
      }
      const path = normalize(join(CLIENT, decodeURIComponent(url.pathname)));
      const file = path !== CLIENT && path !== CLIENT + sep && extname(path) ? path : join(CLIENT, 'index.html');
      if (!file.startsWith(CLIENT + sep)) throw new Fail(404, 'Not found.');
      const data = await readFile(file).catch(() => { throw new Fail(404, 'Not found.'); });
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Content-Security-Policy': CSP }).end(req.method === 'HEAD' ? undefined : data);
    } catch (e) {
      const status = e.status || (e instanceof URIError ? 400 : 500);
      if (status === 500) console.error(e);
      if (!res.headersSent) res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: status === 500 ? 'Something went wrong on the server. Its log will have the details.' : e.message, ...e.more }));
    }
  });
  return { server, db, admin, get content() { return content; }, refresh };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  keepLog(); const port = +(process.env.PORT || 4649), asked = process.env.HOST;
  const { tts, stt, held = [] } = process.env.VOICE_ENGINES === '0' ? {} : findAll([join(process.env.DATA_DIR || join(ROOT, 'data'), 'engines'), join(ROOT, 'voice')]), mine = { tts: process.env.TTS_URL === undefined && tts, stt: process.env.STT_URL === undefined && stt };
  const app = createApp({ dataDir: process.env.DATA_DIR || undefined, allowSignup: process.env.ALLOW_SIGNUP === '1', secureCookie: process.env.SECURE_COOKIE === '1', ttsUrl: process.env.TTS_URL ?? (mine.tts?.url || ''), sttUrl: process.env.STT_URL ?? (mine.stt?.url || ''), contentDir: process.env.CONTENT_DIR || undefined, watchContent: true, held });
  if (held.length) console.log(`macOS is holding back: ${held.join(', ')}. Kakueki left it alone, so you don't get a row of warnings. Get it from the server page in Settings instead, and there's nothing to approve.`);
  const { server, content } = app, host = app.admin?.host(asked) ?? (asked || '127.0.0.1'); startEngines(mine); app.admin?.start();
  server.listen(port, host, () => { console.log(`Kakueki is running at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}  (${content.items.length} items, ${content.stations.length} stations, ${content.journeys.length} stories and quests)`); app.admin?.greet(); });
}
