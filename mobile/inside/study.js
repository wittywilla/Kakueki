// What server/index.js does for one learner, with the same rules and the same answers. mobile/test/inside.test.js sends both the same requests and compares.
import { review } from './server/fsrs.js';
import { progress } from './server/progress.js';
import { grade, strip, practice, TESTS, spoken, draw, begin, keep, sheetOf, mark, brief, lookBack, seenIn, standings } from './server/exam.js';
import { LEVELS } from './server/content.js';
import { SHOP, EARN, MILESTONES, GOAL, GOAL_POINTS } from '../shop.js';
import { CREDITS } from '../cast.js';
import { readBackup, FORMAT } from './backup.js';
const DAY = 86400000;
export class Fail extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const KNOWN = { furigana: 'string', course: 'number', courseAsked: 'number', follow: 'string', typing: 'string', speaking: 'string', theme: 'string', romaji: 'boolean', goal: 'number', retention: 'number', vox: 'number', level: 'string', line: 'string', voice: 'string', rate: 'number', kanjiKana: 'boolean', tour: 'boolean' };
export const allowed = body => Object.entries(body).filter(([k, v]) => Object.hasOwn(KNOWN, k) && KNOWN[k] === typeof v && String(v).length < 200);

// course: local/course.json. about: local/about.json. file(name) reads another file from local/. store: store.js. heard: says whether a line is recorded.
export function createStudy({ course, about, file, store, heard }) {
  const content = { ...course, byId: new Map(course.items.map(i => [i.id, i])) }, moves = new Map(course.moves), stories = new Set(course.journeys), exams = new Map();
  const questions = async level => { if (!LEVELS.includes(level) || !Object.keys(course.examInfo[level]).length) throw new Fail(404, 'No questions for that level yet.'); if (!exams.has(level)) exams.set(level, await file(`exams/${level}.json`)); return exams.get(level); };
  // ---- graded tests: the rules are in exam.js ----
  const poolOf = async level => { if (!Object.hasOwn(TESTS, String(level))) throw new Fail(404, 'No questions for that level yet.'); return questions(level); }, older = (a, b) => a.ts - b.ts || a.id - b.id, resultsOf = (d, level) => d.rows('exams').filter(e => e.level === level).sort(older), nextId = d => d.rows('exams').reduce((n, e) => Math.max(n, e.id), 0) + 1;
  const canPlay = async () => { const has = about.voice && heard ? await heard().catch(() => null) : null; return q => !!has && spoken(q).every(([text, who]) => text.length <= 400 && has(text, who)); };
  const GONE = 'That test isn\'t open any more. It may have been finished or replaced on another device.';
  const byKey = (a, b) => (a.key < b.key ? -1 : 1);

  // Points come from work done, right or wrong, so they are worked out from history and can never be lost.
  function wallet(d) {
    const rows = d.rows('wallet').sort(byKey), of = p => rows.filter(r => r.key.startsWith(p)).map(r => r.key.slice(p.length));
    return { points: d.count * EARN.answer + d.rows('journeys').length * EARN.journey + d.rows('exams').reduce((n, e) => n + (e.result.points ?? EARN.exam), 0) + rows.reduce((a, r) => a + r.amount, 0), owned: rows.filter(r => /^(buy|gift):/.test(r.key)).map(r => r.key.split(':')[1]), goals: of('goal:'), taps: of('tap:') };
  }
  const goodDay = day => /^\d{4}-\d\d-\d\d$/.test(day) && Math.abs(Date.parse(day + 'T12:00:00Z') - Date.now()) < 1.6 * DAY;
  const credit = (d, key, amount) => { if (!d.get('wallet', key)) d.put('wallet', { key, amount, ts: Date.now() }); };
  function rewards(d) { const days = d.rows('wallet').filter(r => r.key.startsWith('tap:')).length; for (const m of MILESTONES) if (days >= m.days) { credit(d, 'streak:' + m.days, m.points); if (m.gift) credit(d, 'gift:' + m.gift, 0); } }
  const tapIn = (d, day) => { credit(d, 'tap:' + day, EARN.tap); rewards(d); };
  const scenes = d => { const o = {}; for (const r of d.rows('scenes')) (o[r.id] ??= {})[r.ending] = r.times; return o; };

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

  const reads = {
    async state(d) {
      const now = Date.now(), cards = d.rows('cards'), rows = await d.since(now - 120 * DAY), seen = rows.filter(r => r.ts > now - 30 * DAY && r.gap !== null && r.gap >= 1); // real recall: first answers given at least a day after the previous one
      return {
        now, user: { name: '', owner: false, desktop: false, inside: true }, settings: d.settings, cards, progress: progress(content, cards, now), wallet: wallet(d), recall: { n: seen.length, ok: seen.filter(r => r.rating > 1).length },
        reviews: rows.map(r => [r.ts, r.gap === null && r.skill === 'recognise' ? 1 : 0, r.rating]), journeys: Object.fromEntries(d.rows('journeys').map(({ id, best, total, times }) => [id, { best, total, times }])), scenes: scenes(d), courseError: null,
        writing: Object.fromEntries(d.rows('writing').map(({ item, ...w }) => [item, w])),
        exams: d.rows('exams').filter(e => !e.result.graded).sort((a, b) => b.ts - a.ts).slice(0, 50).map(({ id, level, ts, seconds, result: r }) => ({ id, level, ts, seconds, right: r.right, count: r.count, estimate: r.estimate, missed: r.detail.filter(x => !x.ok).map(x => x.id) })), examInfo: course.examInfo, gradedInfo: course.gradedInfo,
        graded: standings(LEVELS, d.rows('exams').filter(e => e.result.graded).sort(older).map(({ id, level, ts, result: r }) => ({ id, level, ts, grade: r.graded.grade, score: r.estimate?.score ?? null })), d.rows('sittings')),
      };
    },
    // The same file a server gives, plus the wallet, which here has no other copy.
    async export(d) {
      return { app: 'Kakueki', format: FORMAT, version: about.version, exported: new Date().toISOString(), settings: d.settings, cards: d.rows('cards'), reviews: await d.answers(), journeys: d.rows('journeys'), exams: d.rows('exams').map(({ level, ts, seconds, result }) => ({ level, ts, seconds, result: JSON.stringify(result) })), scenes: scenes(d), writing: d.rows('writing'), wallet: d.rows('wallet') };
    },
  };
  const writes = {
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
    settings(d, body) { d.set('settings', { ...d.settings, ...Object.fromEntries(allowed(body)) }); return d.settings; },
    journeys(d, body) {
      if (!stories.has(body.id)) throw new Fail(404, 'No such story.'); const best = Math.max(0, Math.min(99, body.score | 0)), total = Math.max(0, Math.min(99, body.total | 0)), j = d.get('journeys', body.id), better = !j || best * Math.max(j.total, 1) >= j.best * Math.max(total, 1);
      d.put('journeys', { id: body.id, best: better ? best : j.best, total: better ? total : j.total, times: (j?.times || 0) + 1, last: Date.now() }); return { ok: true };
    },
    // Takes the place of everything that's here. Anything wrong with the file stops it before the first change.
    async restore(d, _, __, got) {
      const worn = {}; d.clear(); for (const [n, rows] of Object.entries(got.rows)) for (const r of rows) d.put(n, r);
      if (!got.wallet) { for (const day of got.days) credit(d, 'tap:' + day, EARN.tap); for (const day of got.goals) credit(d, 'goal:' + day, GOAL_POINTS); for (const r of got.rows.scenes) credit(d, `scene:${r.id}:${r.ending}`, EARN.ending); rewards(d); }
      const { owned } = wallet(d); for (const x of SHOP) if (got.settings[x.type] === x.id && (x.price === 0 || owned.includes(x.id))) worn[x.type] = x.id;
      d.set('settings', { course: course.version, ...Object.fromEntries(allowed(got.settings)), ...worn }); await carry(d); d.set('course', course.etag); return { ok: true };
    },
  };
  const fixed = {
    'GET status': () => ({ user: { name: '', inside: true }, needsSetup: false, signup: false, version: about.version }),
    'GET voices': () => ({ voices: about.voice ? [{ id: 0, name: 'Kakueki\'s own voice', credit: CREDITS, recorded: true }] : [], listen: false }),
    'GET listening': () => ({ ready: about.listening.length > 0, available: about.listening.length > 0, busy: false, bytes: about.listening.reduce((n, f) => n + f.bytes, 0), version: '1', files: about.listening, done: 0, error: null }),
    'GET exam': async (_, url) => ({ questions: practice(await questions(url.searchParams.get('level'))).map(strip) }),
    async 'POST exam'(body) {
      const qs = await questions(body.level), ids = new Set(Array.isArray(body.ids) ? body.ids : []), picked = practice(qs).filter(x => ids.has(x.id)); if (!picked.length) throw new Fail(400, 'No questions were submitted.'); await ready();
      const result = grade(body.level, picked, body.answers || {}); await store.write(d => d.put('exams', { id: nextId(d), level: body.level, ts: Date.now(), seconds: body.seconds | 0, result: { ...result, detail: result.detail.map(({ explain, ...x }) => x) } })); return result;
    },
    async 'GET graded'(_, url) { const level = url.searchParams.get('level'), qs = await poolOf(level); await ready(); return store.read(d => { const s = d.get('sittings', level); return { level, going: s ? sheetOf(s, qs) : null, past: resultsOf(d, level).filter(r => r.result.graded).map(brief) }; }); },
    async 'GET graded/result'(_, url) { await ready(); const r = await store.read(d => d.get('exams', +url.searchParams.get('id') || 0)); if (!r?.result.graded) throw new Fail(404, 'That result isn\'t here.'); return lookBack(r, await poolOf(r.level)); },
    async 'POST graded/start'(body) {
      const { level, length } = body, qs = await poolOf(level); if (!Object.hasOwn(course.gradedInfo[level], String(length))) throw new Fail(400, 'There aren\'t enough questions for that yet.'); const hear = body.sound === 'read' ? null : await canPlay(), id = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''); await ready();
      return store.write(d => { const was = d.get('sittings', level) || null, s = begin(body, { id, level, now: Date.now(), was, items: draw(level, length, qs, { hear, seen: seenIn(resultsOf(d, level), was) }) }); d.put('sittings', s); return sheetOf(s, qs); });
    },
    async 'POST graded/save'(body) { await ready(); return store.write(d => { const s = d.get('sittings', String(body.level)); if (!s || s.id !== body.id) throw new Fail(410, GONE); d.put('sittings', keep(s, body)); return { ok: true }; }); },
    async 'POST graded/finish'(body) {
      const qs = await poolOf(body.level), now = Date.now(); await ready(); return store.write(d => {
        const done = resultsOf(d, body.level).find(r => r.result.graded?.id === body.id); if (body.id && done) return lookBack(done, qs); const was = d.get('sittings', body.level); if (!was || was.id !== body.id) throw new Fail(410, GONE);
        const s = keep(was, body); if (!Object.keys(s.answers).length) throw new Fail(400, 'Answer at least one question first.'); const lately = d.rows('exams').filter(e => e.result.graded && e.ts > now - 20 * 3600e3).reduce((n, e) => n + (e.result.points || 0), 0), row = { id: nextId(d), level: s.level, ts: now, seconds: s.spent, result: mark(s, qs, lately) };
        d.put('exams', row); d.drop('sittings', s); if (goodDay(body.day)) tapIn(d, body.day); return lookBack(row, qs);
      });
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
    await ready(); return (set === reads ? store.read : store.write)(d => set[name](d, body, url));
  };
}
