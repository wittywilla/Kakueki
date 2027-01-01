// What server/index.js does for one learner, with the same rules and the same answers. mobile/test/inside.test.js sends both the same requests and compares.
import { review } from './server/fsrs.js';
import { progress } from './server/progress.js';
import { grade, strip } from './server/exam.js';
import { LEVELS } from './server/content.js';
import { SHOP, EARN, MILESTONES, GOAL, GOAL_POINTS } from '../shop.js';
import { CREDITS } from '../cast.js';
import { digest } from '../secret.js';
import { guess, isLocked, keepLocked, settingLock, show, stricter, tidy, waitLeft, FREE, OPEN, SAY } from '../locks.js';
import { allowed, combine, nothing, readBackup, settle, some, sum, FORMAT } from './server/carried.js';
const DAY = 86400000, UNCHECKED = new Set(['settings', 'erase']);
export class Fail extends Error { constructor(status, msg, more) { super(msg); this.status = status; this.more = more; } }

// course: local/course.json. about: local/about.json. file(name) reads another file from local/. store: store.js.
export function createStudy({ course, about, file, store }) {
  const content = { ...course, byId: new Map(course.items.map(i => [i.id, i])) }, moves = new Map(course.moves), stories = new Set(course.journeys), exams = new Map();
  const questions = async level => { if (!LEVELS.includes(level) || !Object.keys(course.examInfo[level]).length) throw new Fail(404, 'No questions for that level yet.'); if (!exams.has(level)) exams.set(level, await file(`exams/${level}.json`)); return exams.get(level); };
  const byKey = (a, b) => (a.key < b.key ? -1 : 1);

  // Points come from work done, right or wrong, so they are worked out from history and can never be lost.
  function wallet(d) {
    const rows = d.rows('wallet').sort(byKey), of = p => rows.filter(r => r.key.startsWith(p)).map(r => r.key.slice(p.length));
    return { points: d.count * EARN.answer + d.rows('journeys').length * EARN.journey + d.rows('exams').length * EARN.exam + rows.reduce((a, r) => a + r.amount, 0), owned: rows.filter(r => /^(buy|gift):/.test(r.key)).map(r => r.key.split(':')[1]), goals: of('goal:'), taps: of('tap:') };
  }
  const goodDay = day => /^\d{4}-\d\d-\d\d$/.test(day) && Math.abs(Date.parse(day + 'T12:00:00Z') - Date.now()) < 1.6 * DAY;
  const credit = (d, key, amount) => { if (!d.get('wallet', key)) d.put('wallet', { key, amount, ts: Date.now() }); };
  function rewards(d) { const days = d.rows('wallet').filter(r => r.key.startsWith('tap:')).length; for (const m of MILESTONES) if (days >= m.days) { credit(d, 'streak:' + m.days, m.points); if (m.gift) credit(d, 'gift:' + m.gift, 0); } }
  const tapIn = (d, day) => { credit(d, 'tap:' + day, EARN.tap); rewards(d); };
  const scenes = d => { const o = {}; for (const r of d.rows('scenes')) (o[r.id] ??= {})[r.ending] = r.times; return o; };

  // ---- parental controls: the same rules and answers as server/parental.js ----
  // The PIN opens things for this page only, and only in memory, so opening the app again locks them.
  let openTo = 0; const left = () => { const n = openTo - Date.now(); return n > 0 && n <= OPEN ? n : 0; }, KEY = /^[0-9a-f]{64}$/, SALT = /^[0-9a-f]{32}$/;
  const need = (d, lock) => { if (isLocked(d.controls, lock) && !left()) throw new Fail(423, SAY.need, { need: 'pin', lock }); }, must = (body, ...keys) => { for (const k of keys) if (!(k === 'salt' ? SALT : KEY).test(body[k] || '')) throw new Fail(400, SAY.missing); };
  const view = d => ({ ...show(d.controls, left(), Date.now()), ...(d.controls && { salt: d.controls.salt }), ...(d.controls?.code && left() > 0 && { codeHash: d.controls.code }) }), pinHash = key => digest('pin:' + key), codeHash = key => digest('code:' + key);
  // A wrong guess has to be saved, so it's an answer and not an error, which would undo the whole turn. Null means the PIN was right.
  function check(d, key) {
    const c = d.controls; if (!c) throw new Fail(409, SAY.off); const g = guess(c, Date.now()); if (g.wait) { d.set('controls', { ...c, ...g.next }); return new Fail(429, SAY.wait(g.wait), { wait: g.wait }); }
    if (KEY.test(key || '') && pinHash(key) === c.pin) { if (c.wrong || c.until) d.set('controls', { ...c, wrong: 0, until: 0 }); return null; }
    d.set('controls', { ...c, ...g.next }); const wait = waitLeft(g.next, Date.now()); return new Fail(403, wait ? SAY.wait(wait) : SAY.wrong(FREE + 1 - g.next.wrong), { wait });
  }
  const choose = (d, body) => d.set('controls', { ...d.controls, ...tidy({ locks: body.locks ?? d.controls.locks, most: body.most === undefined ? d.controls.most : body.most }) });
  const control = {
    'controls/on'(d, body) { must(body, 'salt', 'key'); if (d.controls) throw new Fail(409, SAY.on); const code = KEY.test(body.recovery || '') ? codeHash(body.recovery) : KEY.test(body.codeHash || '') ? body.codeHash : null; if (!code) throw new Fail(400, SAY.missing); d.set('controls', { salt: body.salt, pin: pinHash(body.key), code, ...tidy(body), by: 'self', since: Date.now(), wrong: 0, until: 0 }); openTo = Date.now() + OPEN; return view(d); },
    'controls/need'(d, body) { need(d, String(body.lock)); return { ok: true, on: !!d.controls }; },
    'controls/open'(d, body) { const no = check(d, body.key); if (no) return no; openTo = Date.now() + OPEN; return view(d); },
    'controls/close'(d) { openTo = 0; return view(d); },
    'controls/change'(d, body) {
      if (!d.controls) throw new Fail(409, SAY.off); need(d, 'controls'); if (body.next === undefined) { choose(d, body); return view(d); }
      must(body, 'salt', 'next'); const no = check(d, body.key); if (no) return no; d.set('controls', { ...d.controls, salt: body.salt, pin: pinHash(body.next), ...(KEY.test(body.recovery || '') && { code: codeHash(body.recovery) }) }); openTo = Date.now() + OPEN; return view(d);
    },
    'controls/off'(d, body) { const no = check(d, body.key); if (no) return no; d.set('controls', null); openTo = 0; return view(d); },
    'controls/stricter'(d, body) { if (!d.controls) throw new Fail(409, SAY.off); choose(d, stricter(d.controls, body)); return view(d); },
    'controls/forgot'(d, body) { must(body, 'code', 'salt', 'key', 'recovery'); if (!d.controls) throw new Fail(409, SAY.off); if (codeHash(body.code) !== d.controls.code) throw new Fail(403, SAY.code); d.set('controls', { ...d.controls, salt: body.salt, pin: pinHash(body.key), code: codeHash(body.recovery), wrong: 0, until: 0 }); openTo = Date.now() + OPEN; return view(d); },
  };

  // A new version of the app may have renamed things. Where both names have a history, the stronger memory stays.
  async function carry(d) {
    for (const [a, b] of moves) {
      if (b === '-') continue; const x = a.slice(2), y = b.slice(2), better = (n, from, to, rank) => { if (!from) return; if (!to.was || from[rank] > to.was[rank]) d.put(n, { ...from, ...to.as }); d.drop(n, from); };
      if (/^j:/.test(a)) better('journeys', d.get('journeys', x), { was: d.get('journeys', y), as: { id: y } });
      else if (/^s:/.test(a)) for (const r of d.rows('scenes').filter(r => r.id === x)) better('scenes', r, { was: d.get('scenes', y, r.ending), as: { id: y } });
      else { for (const k of ['recognise', 'produce']) better('cards', d.get('cards', a, k), { was: d.get('cards', b, k), as: { item: b } }, 's'); better('writing', d.get('writing', a), { was: d.get('writing', b), as: { item: b } }, 'stage'); await d.moveAnswers(a, b); }
    }
  }
  const ready = () => started ??= store.write(async d => { if (!d.settings) d.set('settings', { course: course.version }); if (d.course !== course.etag) { await carry(d); d.set('course', course.etag); } }).catch(e => { started = null; throw e; }); let started = null;

  // Everything here, in the shape carried.js combines.
  const rowsOf = async d => ({ cards: d.rows('cards'), reviews: await d.answers(), journeys: d.rows('journeys'), scenes: d.rows('scenes'), writing: d.rows('writing'), wallet: d.rows('wallet'), exams: d.rows('exams') });
  const reads = {
    erase: d => ({ reset: { mode: 'self', request: null }, delete: { mode: 'self', request: null }, has: numbers(d, d.count), backups: { daily: false, days: null, other: false }, wipes: true }),
    controls: d => view(d),
    async join(d) { const kept = await d.kept(); return { join: 1, name: '', version: about.version, mine: sum(await rowsOf(d)), era: d.era || '', kept: kept.map(({ id, ts, how }) => ({ id, ts, how })) }; },
    async 'join/kept'(d, _, url) { const k = (await d.kept()).find(k => k.id === url.searchParams.get('id')); if (!k) throw new Fail(404, 'That backup is gone.'); return k.file; },
    async state(d) {
      const now = Date.now(), cards = d.rows('cards'), rows = await d.since(now - 120 * DAY), seen = rows.filter(r => r.ts > now - 30 * DAY && r.gap !== null && r.gap >= 1); // real recall: first answers given at least a day after the previous one
      return {
        now, era: d.era || '', user: { name: '', owner: false, desktop: false, inside: true }, settings: d.settings, cards, progress: progress(content, cards, now), wallet: wallet(d), recall: { n: seen.length, ok: seen.filter(r => r.rating > 1).length },
        reviews: rows.map(r => [r.ts, r.gap === null && r.skill === 'recognise' ? 1 : 0, r.rating]), journeys: Object.fromEntries(d.rows('journeys').map(({ id, best, total, times }) => [id, { best, total, times }])), scenes: scenes(d), courseError: null, controls: view(d),
        writing: Object.fromEntries(d.rows('writing').map(({ item, ...w }) => [item, w])),
        exams: d.rows('exams').sort((a, b) => b.ts - a.ts).slice(0, 50).map(({ id, level, ts, seconds, result: r }) => ({ id, level, ts, seconds, right: r.right, count: r.count, estimate: r.estimate, missed: r.detail.filter(x => !x.ok).map(x => x.id) })), examInfo: course.examInfo,
      };
    },
    // The same file a server gives, plus the wallet, which here has no other copy.
    async export(d) {
      return { app: 'Kakueki', format: FORMAT, version: about.version, exported: new Date().toISOString(), settings: d.settings, cards: d.rows('cards'), reviews: await d.answers(), journeys: d.rows('journeys'), exams: d.rows('exams').map(({ level, ts, seconds, result }) => ({ level, ts, seconds, result: JSON.stringify(result) })), scenes: scenes(d), writing: d.rows('writing'), wallet: d.rows('wallet') };
    },
  };
  const numbers = (d, count) => ({ words: d.rows('cards').filter(c => c.skill === 'recognise').length, answers: count, days: d.rows('wallet').filter(w => w.key.startsWith('tap:')).length, stories: d.rows('journeys').length + new Set(d.rows('scenes').map(s => s.id)).size, writing: d.rows('writing').length, tests: d.rows('exams').length, reports: 0 });
  // Nobody signs in here, so there's no password to ask for. The page asks for a word to be typed instead. Backups made here go too.
  const PLACES = ['start', 'line'], erasing = {
    reset(d) { const set = { ...d.settings }; for (const k of PLACES) delete set[k]; for (const k of ['hat', 'design']) if (set[k] && !SHOP.some(x => x.type === k && x.id === set[k] && x.price === 0)) delete set[k]; d.clear(); d.keep([]); d.set('settings', set); return fresh(d); },
    delete(d) { d.clear(); d.keep([]); d.set('settings', { course: course.version }); d.set('controls', null); return fresh(d); },
  }, fresh = d => { const era = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''); d.set('era', era); return { done: true, era }; };
  const writes = {
    erase(d, body) { if (!Object.hasOwn(erasing, body.what) || body.sure !== true) throw new Fail(400, 'Something was missing from that. Nothing was erased.'); need(d, body.what); return erasing[body.what](d); },
    ...control,
    async reviews(d, body) {
      if (!Array.isArray(body.reviews) || body.reviews.length > 2000) throw new Fail(400, 'Expected a list of reviews.');
      const target = Math.min(0.97, Math.max(0.75, +d.settings.retention || 0.9)), now = Date.now(), out = new Map();
      for (const r of body.reviews.filter(Boolean).sort((a, b) => a.ts - b.ts)) {
        const item = moves.get(r.item) ?? r.item; // answered before a rename
        if (!content.byId.has(item) || !['recognise', 'produce'].includes(r.skill) || ![1, 2, 3, 4].includes(r.rating) || typeof r.id !== 'string' || r.id.length > 64) continue;
        if (await d.answered(r.id)) continue; // already saved
        const card = d.get('cards', item, r.skill); let ts = Math.min(now, Number.isFinite(r.ts) ? r.ts : now); if (card) ts = Math.max(ts, card.last);
        const next = { item, skill: r.skill, ...review(card, r.rating, ts, target) };
        d.put('reviews', { id: r.id, item, skill: r.skill, rating: r.rating, ts, gap: card ? (ts - card.last) / DAY : null, source: String(r.source || '').slice(0, 20) }); d.put('cards', next); out.set(item + r.skill, next);
      }
      if (out.size && goodDay(body.day) && typeof body.zone === 'number' && Math.abs(body.zone) <= 900) {
        const start = Date.parse(body.day + 'T00:00:00Z') + body.zone * 60000; tapIn(d, body.day); if (await d.between(start, start + DAY) >= GOAL) credit(d, 'goal:' + body.day, GOAL_POINTS);
      }
      return { cards: [...out.values()], wallet: wallet(d), progress: progress(content, d.rows('cards'), now) };
    },
    known(d, body) {
      need(d, 'level');
      const now = Date.now(), items = Array.isArray(body.items) ? body.items : [], days = Math.max(17, Math.min(120, (body.of || items.length || 0) / 20)); let n = 0;
      for (const item of items.slice(0, 5000)) if (content.byId.has(item) && !d.get('cards', item, 'recognise')) { d.put('cards', { item, skill: 'recognise', s: 20, d: 5, last: now, due: Math.round(now + (3 + Math.random() * days) * DAY), reps: 1, lapses: 0, rating: 3 }); n++; }
      return { added: n };
    },
    tap(d, body) { if (!goodDay(body.day)) throw new Fail(400, 'That is not today.'); tapIn(d, body.day); return wallet(d); },
    writing(d, body) {
      const now = Date.now(), int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max, rows = Array.isArray(body.rows) ? body.rows : [];
      for (const r of rows.slice(0, 5000)) if (r && ['kana', 'kanji'].includes(content.byId.get(r.item)?.kind) && int(r.stage, 3) && int(r.clean, 99) && int(r.tries, 1e6) && Number.isFinite(r.ts)) {
        const ts = Math.min(now, Math.round(r.ts)), was = d.get('writing', r.item); if (!was || ts >= was.ts) d.put('writing', { item: r.item, stage: r.stage, clean: r.clean, tries: r.tries, ts });
      }
      if (body.rows?.length && goodDay(body.day)) tapIn(d, body.day); return { wallet: wallet(d) };
    },
    scenes(d, body) {
      const ending = String(body.ending), id = body.id; if (!Object.hasOwn(course.endings, id) || !course.endings[id].includes(ending)) throw new Fail(404, 'No such ending.');
      d.put('scenes', { id, ending, times: (d.get('scenes', id, ending)?.times || 0) + 1, last: Date.now() }); credit(d, `scene:${id}:${ending}`, EARN.ending); if (goodDay(body.day)) tapIn(d, body.day);
      return { scenes: scenes(d), wallet: wallet(d) };
    },
    buy(d, body) {
      const thing = SHOP.find(x => x.id === body.id), w = wallet(d); if (!thing) throw new Fail(404, 'That is not in the shop.'); const mine = w.owned.includes(thing.id);
      if (thing.days && !mine) throw new Fail(400, `You'll get this after studying for ${thing.days} days.`);
      if (!mine && thing.price) { if (w.points < thing.price) throw new Fail(400, `You need ${thing.price - w.points} more points.`); credit(d, 'buy:' + thing.id, -thing.price); }
      d.set('settings', { ...d.settings, [thing.type]: thing.id }); return { wallet: wallet(d), settings: d.settings };
    },
    settings(d, body) { const set = Object.fromEntries(allowed(body)), next = { ...d.settings, ...set }, lock = body.synced !== true && settingLock(d.controls, d.settings, set); if (lock) need(d, lock); d.set('settings', body.synced === true && !left() ? keepLocked(d.controls, d.settings, next) : next); return d.settings; },
    journeys(d, body) {
      if (!stories.has(body.id)) throw new Fail(404, 'No such story.'); const best = Math.max(0, Math.min(99, body.score | 0)), total = Math.max(0, Math.min(99, body.total | 0)), j = d.get('journeys', body.id), better = !j || best * Math.max(j.total, 1) >= j.best * Math.max(total, 1);
      d.put('journeys', { id: body.id, best: better ? best : j.best, total: better ? total : j.total, times: (j?.times || 0) + 1, last: Date.now() }); return { ok: true };
    },
    // Takes the place of everything that's here. Anything wrong with the file stops it before the first change.
    async restore(d, _, __, got) {
      need(d, 'restore');
      const worn = {}; d.clear(); for (const [n, rows] of Object.entries(got.rows)) for (const r of rows) d.put(n, r);
      if (!got.wallet) { for (const day of got.days) credit(d, 'tap:' + day, EARN.tap); for (const day of got.goals) credit(d, 'goal:' + day, GOAL_POINTS); for (const r of got.rows.scenes) credit(d, `scene:${r.id}:${r.ending}`, EARN.ending); rewards(d); }
      const { owned } = wallet(d); for (const x of SHOP) if (got.settings[x.type] === x.id && (x.price === 0 || owned.includes(x.id))) worn[x.type] = x.id;
      d.set('settings', { course: course.version, ...Object.fromEntries(allowed(got.settings)), ...worn }); await carry(d); d.set('course', course.etag); return { ok: true };
    },
  };
  // Bringing progress back from a server. The same rules as the server's own POST /api/join, and a copy of what was here stays too.
  async function bring(body) {
    const { id, how } = body, got = readBackup(body.file, m => new Fail(400, m)); if (!/^[\w-]{8,64}$/.test(id || '') || !['combine', 'replace'].includes(how)) throw new Fail(400, 'Something was missing from that. Nothing has changed.'); await ready();
    return store.write(async d => {
      const kept = await d.kept(); if (kept.some(k => k.id === id)) return { ok: true, mine: sum(await rowsOf(d)), again: true }; if (how === 'replace') need(d, 'restore');
      const was = await rowsOf(d), from = how === 'replace' ? nothing() : was, rows = combine(from, got, { moves });
      if (some(was)) d.keep([{ id, ts: Date.now(), how, file: await reads.export(d) }, ...kept].slice(0, 3)); if (how === 'replace') d.clear();
      for (const [n, list] of Object.entries(rows)) { const had = new Set(from[n]); for (const r of list) if (!had.has(r)) d.put(n, r); }
      const next = settle(d.settings, got.settings, rows.wallet, how === 'replace'); d.set('settings', left() ? next : keepLocked(d.controls, d.settings, next)); return { ok: true, mine: sum(rows) };
    });
  }
  const fixed = {
    'POST join': body => bring(body),
    'GET status': () => ({ user: { name: '', inside: true }, needsSetup: false, signup: false, version: about.version }),
    'GET voices': () => ({ voices: about.voice ? [{ id: 0, name: 'Kakueki\'s own voice', credit: CREDITS, recorded: true }] : [], listen: false }),
    'GET listening': () => ({ ready: about.listening.length > 0, available: about.listening.length > 0, busy: false, bytes: about.listening.reduce((n, f) => n + f.bytes, 0), version: '1', files: about.listening, done: 0, error: null }),
    'GET exam': async (_, url) => ({ questions: (await questions(url.searchParams.get('level'))).map(strip) }),
    async 'POST exam'(body) {
      const qs = await questions(body.level), ids = new Set(Array.isArray(body.ids) ? body.ids : []), picked = qs.filter(x => ids.has(x.id)); if (!picked.length) throw new Fail(400, 'No questions were submitted.'); await ready();
      const result = grade(body.level, picked, body.answers || {}); await store.write(d => d.put('exams', { id: d.rows('exams').reduce((n, e) => Math.max(n, e.id), 0) + 1, level: body.level, ts: Date.now(), seconds: body.seconds | 0, result: { ...result, detail: result.detail.map(({ explain, ...x }) => x) } })); return result;
    },
    // check: only say what's in the file.
    async 'POST restore'(body) {
      const got = readBackup(body.file, m => new Fail(400, m)), { cards, reviews } = got.rows; if (body.check) return { words: cards.filter(c => c.skill === 'recognise').length, answers: reviews.length, exported: got.exported, server: !got.wallet };
      await ready(); return store.write(d => writes.restore(d, null, null, got));
    },
  };
  return async function answer(method, name, body, url) {
    const key = `${method} ${name}`; if (Object.hasOwn(fixed, key)) return fixed[key](body, url);
    const set = method === 'GET' ? reads : method === 'POST' ? writes : {}; if (!Object.hasOwn(set, name)) throw new Fail(404, 'Not found.');
    await ready(); const out = await (set === reads ? store.read : store.write)(d => {
      // The same rule as the server's: nothing from before a reset is saved.
      if (set === writes && !UNCHECKED.has(name) && !name.startsWith('controls/') && body.era !== undefined && body.era !== (d.era || '')) throw new Fail(409, 'Your progress was reset or put back to an earlier point, so what this page was saving is out of date. Reload Kakueki to carry on.', { reset: true });
      return set[name](d, body, url);
    }); if (out instanceof Fail) throw out; return out;
  };
}
