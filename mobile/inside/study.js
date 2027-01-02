// What server/index.js does for one learner, with the same rules and the same answers. mobile/test/inside.test.js sends both the same requests and compares.
import { review } from './server/fsrs.js';
import { progress } from './server/progress.js';
import { grade, strip, practice, spoken, lookBack } from './server/exam.js';
import { TEST, ORDER, ALL, graded } from './server/overall.js';
import { LEVELS } from './server/content.js';
import { SHOP, EARN, MILESTONES, GOAL, GOAL_POINTS } from '../shop.js';
import { CREDITS } from '../cast.js';
import { allowed, combine, markOf, nothing, pointsOf, readBackup, settle, some, sum, FORMAT } from './server/carried.js';
import { addProgress, KEEP, noteOf, readProgress, undoProgress } from './server/progress-file.js';
import { earned } from '../stamp-rules.js';
import { combineStamps, copyOf, plainPng, readStamps, renamed } from '../stamp-sync.js';
import * as express from '../express-host.js';
import { TIERS, LINE_TIMES } from '../express-rules.js';
import { rowOf, shape, AT_ONCE, MOST_WATCHED } from '../watched-rules.js';
const DAY = 86400000;
const EARNS = new Set(['reviews', 'tap', 'writing', 'scenes', 'journeys']);
export class Fail extends Error { constructor(status, msg) { super(msg); this.status = status; } }
// course: local/course.json. about: local/about.json. file(name) reads another file from local/. store: store.js. heard: says whether a line is recorded.
export function createStudy({ course, about, file, store, heard }) {
  const content = { ...course, byId: new Map([...course.items, ...(course.places || []).map(id => ({ id, kind: 'place' }))].map(i => [i.id, i])) }, moves = new Map(course.moves), stories = new Set(course.journeys), exams = new Map();
  const questions = async level => { if (!LEVELS.includes(level) || !Object.keys(course.examInfo[level]).length) throw new Fail(404, 'No questions for that level yet.'); if (!exams.has(level)) exams.set(level, await file(`exams/${level}.json`)); return exams.get(level); };
  // Express challenges need the whole course, which is only read when someone races.
  let whole = null; const full = () => whole ??= file('content.json').then(c => ({ ...c, byId: new Map(c.items.map(i => [i.id, i])) })).catch(e => { whole = null; throw e; });
  const raceOf = d => ({
    course: d.settings.course || 1, met: id => !!d.get('cards', id, 'recognise'), run: id => d.get('runs', id), runs: () => d.rows('runs'), dropRun: r => d.drop('runs', r), putRun: r => d.put('runs', r), best: scope => d.get('express', scope) || null, putBest: b => d.put('express', b),
    credit: (key, n) => { const fresh = !d.get('wallet', key); credit(d, key, n); return fresh; }, tap: day => { if (!goodDay(day)) return false; tapIn(d, day); return true; },
    stamp: k => { const was = d.get('scenes', 'express', k); d.put('scenes', { id: 'express', ending: k, times: (was?.times || 0) + 1, last: Date.now() }); return !was; },
  });
  // ---- graded tests: the rules are in exam.js and overall.js ----
  const poolsFor = async level => Object.fromEntries(await Promise.all((level === ALL ? ORDER : ORDER.filter(l => l === level)).filter(l => Object.keys(course.examInfo[l]).length).map(async l => [l, await questions(l)]))), older = (a, b) => a.ts - b.ts || a.id - b.id, resultsOf = d => d.rows('exams').sort(older), nextId = d => d.rows('exams').reduce((n, e) => Math.max(n, e.id), 0) + 1;
  // One request about a graded test: what it was, what overall.js says to do, and keeping that.
  const gradedCall = async (action, body, hear = null) => {
    const level = String(body.level), pools = await poolsFor(level), b = await book(), id = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''); await ready(); return store[action === 'list' ? 'read' : 'write'](d => {
      const out = graded(action, body, { pools, info: course.gradedInfo, now: Date.now(), id, hear, was: d.get('sittings', level) || null, rows: () => resultsOf(d) }); if (out.error) throw new Fail(...out.error);
      if (out.sitting) d.put('sittings', out.sitting); if (!out.row) return out.reply; const row = { id: nextId(d), ...out.row }; d.put('exams', row); d.drop('sittings', { level }); if (goodDay(body.day)) tapIn(d, body.day); const reply = out.reply(row.id), newStamps = stampUp(d, b); return newStamps.length ? { ...reply, newStamps } : reply;
    });
  };
  const canPlay = async () => { const has = about.voice && heard ? await heard().catch(() => null) : null; return q => !!has && spoken(q).every(([text, who]) => text.length <= 400 && has(text, who)); };
  const byKey = (a, b) => (a.key < b.key ? -1 : 1);

  // Points come from work done, right or wrong, so they are worked out from history and can never be lost.
  function wallet(d) {
    const rows = d.rows('wallet').sort(byKey), of = p => rows.filter(r => r.key.startsWith(p)).map(r => r.key.slice(p.length));
    return { points: d.count * EARN.answer + pointsOf({ reviews: [], journeys: d.rows('journeys'), exams: d.rows('exams'), wallet: rows, brought: d.brought }), owned: rows.filter(r => /^(buy|gift):/.test(r.key)).map(r => r.key.split(':')[1]), goals: of('goal:'), taps: of('tap:') };
  }
  const goodDay = day => /^\d{4}-\d\d-\d\d$/.test(day) && Math.abs(Date.parse(day + 'T12:00:00Z') - Date.now()) < 1.6 * DAY;
  const credit = (d, key, amount) => { if (!d.get('wallet', key)) d.put('wallet', { key, amount, ts: Date.now() }); };
  function rewards(d) { const days = d.rows('wallet').filter(r => r.key.startsWith('tap:')).length; for (const m of MILESTONES) if (days >= m.days) { credit(d, 'streak:' + m.days, m.points); if (m.gift) credit(d, 'gift:' + m.gift, 0); } }
  const done = (d, mark) => { if (d.brought.includes(mark)) d.set('brought', d.brought.filter(m => m !== mark)); }; // it came from a progress file, and now it's been done here
  const tapIn = (d, day) => { credit(d, 'tap:' + day, EARN.tap); rewards(d); };
  const scenes = d => { const o = Object.create(null); for (const r of d.rows('scenes')) (o[r.id] ??= {})[r.ending] = r.times; return o; };

  // A new version of the app may have renamed things. Where both names have a history, the stronger memory stays.
  async function carry(d) {
    const rename = (a, b) => { for (const r of d.rows('stamps')) if (r.id === a || r.id.startsWith(a + ':')) { const id = b + r.id.slice(a.length); d.drop('stamps', r); if (!d.get('stamps', id)) d.put('stamps', { ...r, id }); } };
    const from = new Set(d.brought); if (from.size) { const marks = n => d.rows(n).map(r => [markOf[n](r), r]), to = id => { const b = moves.get(id); return b && b !== '-' ? b : id; }; d.set('brought', [...new Set([...marks('writing').map(([m, r]) => [m, 'w:' + to(r.item)]), ...marks('journeys').map(([m, r]) => [m, to('j:' + r.id)]), ...marks('scenes').map(([m, r]) => [m, to('s:' + r.id) + ':' + r.ending])].filter(([m, n]) => from.has(m) && (m === n || !/^j:/.test(n) || !d.get('journeys', n.slice(2)))).map(([, n]) => n))]); }
    for (const [a, b] of moves) {
      if (b === '-') continue; const x = a.slice(2), y = b.slice(2), better = (n, from, to, rank) => { if (!from) return; if (!to.was || from[rank] > to.was[rank]) d.put(n, { ...from, ...to.as }); d.drop(n, from); };
      if (/^j:/.test(a)) { better('journeys', d.get('journeys', x), { was: d.get('journeys', y), as: { id: y } }); rename(a, b); }
      else if (/^s:/.test(a)) for (const r of d.rows('scenes').filter(r => r.id === x)) better('scenes', r, { was: d.get('scenes', y, r.ending), as: { id: y } }); if (/^s:/.test(a)) rename(a, b);
      else { for (const k of ['recognise', 'produce']) better('cards', d.get('cards', a, k), { was: d.get('cards', b, k), as: { item: b } }, 's'); better('writing', d.get('writing', a), { was: d.get('writing', b), as: { item: b } }, 'stage'); await d.moveAnswers(a, b); const met = d.get('met', a); if (met) { d.drop('met', met); meet(d, b, met.ts); } }
    }
  }
  // Stamps work as they do on a server: server/stamps.js and client/stamp-rules.js. Nobody makes their own here, so the only extra ones came in a file.
  const book = () => pages ??= file('stamps.json').then(({ list, stations }) => ({ list, known: new Map(list.map(s => [s.id, s])), about: { stations, items: course.items } })).catch(e => { pages = null; throw e; }); let pages = null, fresh = [];
  const meet = (d, item, ts) => { const was = d.get('met', item); if (!was || ts < was.ts) d.put('met', { item, ts }); };
  const stampUp = (d, b) => {
    const from = new Set(d.brought), own = n => () => d.rows(n).filter(r => !from.has(markOf[n](r))); // what came from a progress file earns nothing until it's done here
    const met = d.rows('met'), have = new Map(d.rows('stamps').map(r => [r.id, r.ts])), rows = n => () => d.rows(n), got = earned(b.list, { scenes: own('scenes'), journeys: own('journeys'), exams: rows('exams'), writing: own('writing'), days: () => d.rows('wallet').filter(r => r.key.startsWith('tap:')).map(r => r.key.slice(4)), met: () => new Map(met.map(r => [r.item, r.ts])) }, have, b.about);
    for (const r of got) d.put('stamps', { ...r, stamp: copyOf(b.known.get(r.id)) }); return got;
  };
  // The stamps in a file join the ones that are here, so none goes missing.
  const takeStamps = (d, b, { stamps, pictures }, mine = d.rows('stamps')) => { for (const r of combineStamps(mine, renamed(stamps, moves))) d.put('stamps', { ...r, stamp: r.stamp || (b.known.has(r.id) ? copyOf(b.known.get(r.id)) : null) }); for (const [id, png] of pictures) d.put('stampPictures', { id, png }); };
  const stampsIn = (got, b) => readStamps(got.stamps, { known: b.known, redraw: plainPng, fail: () => new Fail(400, 'This file is damaged, so nothing has changed. Try another copy of it.') });
  const shown = (d, b) => { const rows = d.rows('stamps').sort((x, y) => (x.id < y.id ? -1 : 1)); return { stamps: Object.fromEntries(rows.map(r => [r.id, r.ts])), ownStamps: { server: null, name: '', list: rows.filter(r => !b.known.has(r.id) && r.stamp).map(r => r.stamp), secret: 0 } }; };
  const ready = () => started ??= book().then(b => store.write(async d => {
    if (!d.settings) d.set('settings', { course: course.version }); if (d.course !== course.etag) { await carry(d); d.set('course', course.etag); }
    if (d.count && !d.rows('met').length) for (const r of await d.answers()) meet(d, r.item, r.ts); fresh = stampUp(d, b); // from before the app had stamps like these
  })).catch(e => { started = null; throw e; }); let started = null;

  // Everything here, in the shape carried.js combines.
  const rowsOf = async d => ({ cards: d.rows('cards'), reviews: await d.answers(), journeys: d.rows('journeys'), scenes: d.rows('scenes'), watched: d.rows('watched'), writing: d.rows('writing'), wallet: d.rows('wallet'), express: d.rows('express'), exams: d.rows('exams'), brought: d.brought });
  const courseFor = { stops: course.stops, kind: id => content.byId.get(id)?.kind, story: id => stories.has(id), ending: (id, end) => Object.hasOwn(course.endings, id) && course.endings[id].includes(end) };
  const mine = d => ({ cards: d.rows('cards'), writing: d.rows('writing'), journeys: d.rows('journeys'), scenes: d.rows('scenes'), settings: d.settings }), lastLoad = ([n]) => (n ? { id: n.id, ts: n.ts, from: n.from, new: n.new, better: n.better } : null);
  const reads = {
    async load(d) { return { last: lastLoad(await d.loads()) }; },
    async join(d) { const kept = await d.kept(); return { join: 1, name: '', version: about.version, mine: sum(await rowsOf(d)), kept: kept.map(({ id, ts, how }) => ({ id, ts, how })) }; },
    async 'join/kept'(d, _, url) { const k = (await d.kept()).find(k => k.id === url.searchParams.get('id')); if (!k) throw new Fail(404, 'That backup is gone.'); return k.file; },
    async state(d) {
      const b = await book(), newStamps = fresh.splice(0), now = Date.now(), cards = d.rows('cards'), rows = await d.since(now - 120 * DAY), seen = rows.filter(r => r.ts > now - 30 * DAY && r.gap !== null && r.gap >= 1); // real recall: first answers given at least a day after the previous one
      return {
        now, user: { name: '', owner: false, desktop: false, inside: true }, settings: d.settings, cards, progress: progress(content, cards, now), wallet: wallet(d), recall: { n: seen.length, ok: seen.filter(r => r.rating > 1).length },
        reviews: rows.map(r => [r.ts, r.gap === null && r.skill === 'recognise' ? 1 : 0, r.rating]), journeys: Object.fromEntries(d.rows('journeys').map(({ id, best, total, times }) => [id, { best, total, times }])), scenes: scenes(d), watched: shape(d.rows('watched')), express: express.medals(d.rows('express').sort((a, b) => (a.scope < b.scope ? -1 : 1))), courseError: null, ...shown(d, b), ...(newStamps.length && { newStamps }),
        writing: Object.fromEntries(d.rows('writing').map(({ item, ...w }) => [item, w])),
        exams: d.rows('exams').filter(e => !e.result.graded).sort((a, b) => b.ts - a.ts).slice(0, 50).map(({ id, level, ts, seconds, result: r }) => ({ id, level, ts, seconds, right: r.right, count: r.count, estimate: r.estimate, missed: r.detail.filter(x => !x.ok).map(x => x.id) })), examInfo: course.examInfo, gradedInfo: course.gradedInfo,
        graded: TEST.standings(resultsOf(d).filter(r => r.result.graded), d.rows('sittings')),
      };
    },
    // The same file a server gives, plus the wallet, which here has no other copy.
    async export(d) {
      const b = await book();
      return { app: 'Kakueki', format: FORMAT, version: about.version, exported: new Date().toISOString(), settings: d.settings, cards: d.rows('cards'), reviews: await d.answers(), journeys: d.rows('journeys'), exams: d.rows('exams').map(({ level, ts, seconds, result }) => ({ level, ts, seconds, result: JSON.stringify(result) })), scenes: scenes(d), watched: d.rows('watched').sort((a, b) => (a.id + ' ' + a.what < b.id + ' ' + b.what ? -1 : 1)), writing: d.rows('writing'), express: d.rows('express'), stamps: d.rows('stamps').map(({ id, ts, stamp }) => ({ id, ts, ...(!b.known.has(id) && stamp && { stamp }) })), stampPictures: Object.fromEntries(d.rows('stampPictures').map(p => [p.id, p.png])), wallet: d.rows('wallet'), ...(d.brought.length && { brought: d.brought }) };
    },
    async stamps(d) { return shown(d, await book()); },
  };
  const writes = {
    'stamps/picture': (d, body) => { const p = d.get('stampPictures', String(body.id || '')); if (!p) throw new Fail(404, 'That picture is gone.'); return p; },
    async reviews(d, body) {
      if (!Array.isArray(body.reviews) || body.reviews.length > 2000) throw new Fail(400, 'Expected a list of reviews.');
      const target = Math.min(0.97, Math.max(0.75, +d.settings.retention || 0.9)), now = Date.now(), out = new Map();
      for (const r of body.reviews.filter(Boolean).sort((a, b) => a.ts - b.ts)) {
        const item = moves.get(r.item) ?? r.item; // answered before a rename
        if (!content.byId.has(item) || !['recognise', 'produce'].includes(r.skill) || ![1, 2, 3, 4].includes(r.rating) || typeof r.id !== 'string' || r.id.length > 64) continue;
        if (await d.answered(r.id)) continue; // already saved
        const card = d.get('cards', item, r.skill); let ts = Math.min(now, Number.isFinite(r.ts) ? r.ts : now); if (card) ts = Math.max(ts, card.last);
        const next = { item, skill: r.skill, ...review(card, r.rating, ts, target) };
        d.put('reviews', { id: r.id, item, skill: r.skill, rating: r.rating, ts, gap: card ? (ts - card.last) / DAY : null, source: String(r.source || '').slice(0, 20) }); d.put('cards', next); meet(d, item, ts); out.set(item + r.skill, next);
      }
      if (out.size && goodDay(body.day) && typeof body.zone === 'number' && Math.abs(body.zone) <= 900) {
        const start = Date.parse(body.day + 'T00:00:00Z') + body.zone * 60000; tapIn(d, body.day); if (await d.between(start, start + DAY) >= GOAL) credit(d, 'goal:' + body.day, GOAL_POINTS);
      }
      return { cards: [...out.values()], wallet: wallet(d), progress: progress(content, d.rows('cards'), now) };
    },
    known(d, body) {
      // The same as the server: with a "drop" list, items come least certain first and are checked in that order, about 12 a day. A first real answer never gives a memory as long as 20 days.
      const now = Date.now(), list = x => (Array.isArray(x) ? x : []).slice(0, 8000), items = list(body.items), of = +body.of || items.length, placed = Array.isArray(body.drop), days = Math.max(17, placed ? of / 12 : Math.min(120, of / 20)), from = +body.from || 0; let n = 0, dropped = 0;
      for (const id of list(body.drop)) { const c = d.get('cards', String(id), 'recognise'); if (c && c.reps === 1 && c.s >= 20) { d.drop('cards', c); dropped++; } }
      items.forEach((item, i) => { if (!content.byId.has(item) || d.get('cards', item, 'recognise')) return; const wait = 3 + (placed ? (from + i + Math.random()) / of : Math.random()) * days; d.put('cards', { item, skill: 'recognise', s: placed ? Math.max(20, wait) : 20, d: 5, last: now, due: Math.round(now + wait * DAY), reps: 1, lapses: 0, rating: 3 }); n++; });
      return { added: n, ...(placed && { dropped }) };
    },
    tap(d, body) { if (!goodDay(body.day)) throw new Fail(400, 'That is not today.'); tapIn(d, body.day); return wallet(d); },
    writing(d, body) {
      const now = Date.now(), int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max, rows = Array.isArray(body.rows) ? body.rows : [];
      for (const r of rows.slice(0, 5000)) if (r && ['kana', 'kanji'].includes(content.byId.get(r.item)?.kind) && int(r.stage, 3) && int(r.clean, 99) && int(r.tries, 1e6) && Number.isFinite(r.ts)) {
        const ts = Math.min(now, Math.round(r.ts)), was = d.get('writing', r.item); if (!was || ts >= was.ts) d.put('writing', { item: r.item, stage: r.stage, clean: r.clean, tries: r.tries, ts }); done(d, 'w:' + r.item);
      }
      if (body.rows?.length && goodDay(body.day)) tapIn(d, body.day); return { wallet: wallet(d) };
    },
    watched(d, body) {
      const now = Date.now(), rows = (Array.isArray(body.rows) ? body.rows : []).slice(0, AT_ONCE).map(r => rowOf(r, now)).filter(Boolean), ids = new Set(rows.map(r => r.id));
      if (d.rows('watched').length + rows.filter(r => !d.get('watched', r.id, r.what)).length > MOST_WATCHED) throw new Fail(413, 'That\'s more episodes than Kakueki can keep track of.');
      for (const r of rows) { const was = d.get('watched', r.id, r.what); if (!was || r.ts >= was.ts) d.put('watched', r); }
      return { now, watched: shape(d.rows('watched').filter(r => ids.has(r.id))) };
    },
    scenes(d, body) {
      const ending = String(body.ending), id = body.id; if (!Object.hasOwn(course.endings, id) || !course.endings[id].includes(ending)) throw new Fail(404, 'No such ending.');
      d.put('scenes', { id, ending, times: (d.get('scenes', id, ending)?.times || 0) + 1, last: Date.now() }); done(d, `s:${id}:${ending}`); credit(d, `scene:${id}:${ending}`, EARN.ending); if (goodDay(body.day)) tapIn(d, body.day);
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
      d.put('journeys', { id: body.id, best: better ? best : j.best, total: better ? total : j.total, times: (j?.times || 0) + 1, last: Date.now() }); done(d, 'j:' + body.id); return { ok: true };
    },
    // Takes the place of everything that's here. Anything wrong with the file stops it before the first change.
    async restore(d, _, __, got) {
      const worn = {}; d.clear(); for (const [n, rows] of Object.entries(got.rows)) for (const r of rows) d.put(n, r); d.set('brought', got.brought);
      if (!got.wallet) { for (const day of got.days) credit(d, 'tap:' + day, EARN.tap); for (const day of got.goals) credit(d, 'goal:' + day, GOAL_POINTS); for (const r of got.rows.scenes) if (r.id !== 'express') credit(d, `scene:${r.id}:${r.ending}`, EARN.ending); for (const r of got.rows.express) TIERS.slice(0, r.tier + 1).forEach(t => credit(d, `express:${r.scope}:${t.id}`, t.points * (r.scope.startsWith('line:') ? LINE_TIMES : 1))); rewards(d); }
      const { owned } = wallet(d); for (const x of SHOP) if (got.settings[x.type] === x.id && (x.price === 0 || owned.includes(x.id))) worn[x.type] = x.id;
      d.set('settings', { course: course.version, ...Object.fromEntries(allowed(got.settings)), ...worn }); await carry(d); d.set('course', course.etag); const b = await book();
      for (const r of got.rows.reviews) meet(d, moves.get(r.item) ?? r.item, r.ts); takeStamps(d, b, got.book); fresh = stampUp(d, b); return { ok: true };
    },
  };
  // Bringing progress back from a server. The same rules as the server's own POST /api/join, and a copy of what was here stays too.
  async function bring(body) {
    const { id, how } = body, got = readBackup(body.file, m => new Fail(400, m)); if (!/^[\w-]{8,64}$/.test(id || '') || !['combine', 'replace'].includes(how)) throw new Fail(400, 'Something was missing from that. Nothing has changed.'); const b = await book(), came = stampsIn(got, b); await ready();
    return store.write(async d => {
      const kept = await d.kept(); if (kept.some(k => k.id === id)) return { ok: true, mine: sum(await rowsOf(d)), again: true };
      const was = await rowsOf(d), from = how === 'replace' ? nothing() : was, rows = combine(from, got, { moves });
      if (some(was)) d.keep([{ id, ts: Date.now(), how, file: await reads.export(d) }, ...kept].slice(0, 3)); const stuck = d.rows('stamps'), art = d.rows('stampPictures'); if (how === 'replace') { d.clear(); for (const p of art) d.put('stampPictures', p); }
      for (const [n, list] of Object.entries(rows)) { if (n === 'brought') continue; const had = new Set(from[n]); for (const r of list) if (!had.has(r)) d.put(n, r); } d.set('brought', rows.brought);
      d.set('settings', settle(d.settings, got.settings, rows.wallet, how === 'replace'));
      for (const r of rows.reviews) meet(d, r.item, r.ts); takeStamps(d, b, came, stuck); fresh.push(...stampUp(d, b)); return { ok: true, mine: sum(rows) }; // stamps stay, whichever progress was chosen
    });
  }
  // A progress file, by the server's own rules: server/PROGRESS-FILE.md.
  async function load(body) {
    const { id } = body; if (!body.check && !/^[\w-]{8,64}$/.test(id || '')) throw new Fail(400, 'Something was missing from that. Nothing has changed.'); await ready();
    const had = await store.read(d => d.loads()); if (!body.check && had.some(n => n.id === id)) return { ok: true, again: true, last: lastLoad(had) };
    const file = readProgress(body.file, m => new Fail(400, m)), plan = d => addProgress(mine(d), file, courseFor, { moves }); if (body.check) return store.read(d => plan(d).summary);
    return store.write(async d => {
      const add = plan(d), list = await d.loads(); if (!add.summary.changes) return { ok: true, summary: add.summary, last: lastLoad(list) }; const note = noteOf(id, Date.now(), add, d.brought), next = [note, ...list].slice(0, KEEP);
      for (const [n, rows] of Object.entries(add.put)) for (const r of rows) d.put(n, r); d.set('settings', { ...d.settings, ...add.settings }); d.set('brought', [...new Set([...d.brought, ...add.marks])].sort()); d.keepLoads(next); return { ok: true, summary: add.summary, last: lastLoad(next) };
    });
  }
  const undoLoad = async body => { await ready(); return store.write(async d => {
    const [note, ...rest] = await d.loads(); if (!note || note.id !== body.id) throw new Fail(404, 'There\'s nothing to undo here any more.'); const back = undoProgress(mine(d), note), gone = new Set(back.marks);
    for (const [n, rows] of Object.entries(back.drop)) for (const r of rows) d.drop(n, r); for (const [n, rows] of Object.entries(back.put)) for (const r of rows) d.put(n, r); d.set('settings', back.settings); d.set('brought', d.brought.filter(m => !gone.has(m))); d.keepLoads(rest); return { ok: true, stayed: back.stay, last: lastLoad(rest) };
  }); };
  const fixed = {
    'POST load': body => load(body),
    'POST load/undo': body => undoLoad(body),
    'POST join': body => bring(body),
    'GET status': () => ({ user: { name: '', inside: true }, needsSetup: false, signup: false, version: about.version }),
    'GET voices': () => ({ voices: about.voice ? [{ id: 0, name: 'Kakueki\'s own voice', credit: CREDITS, recorded: true }] : [], listen: false }),
    'GET listening': () => ({ ready: about.listening.length > 0, available: about.listening.length > 0, busy: false, bytes: about.listening.reduce((n, f) => n + f.bytes, 0), version: '1', files: about.listening, done: 0, error: null }),
    'GET exam': async (_, url) => ({ questions: practice(await questions(url.searchParams.get('level'))).map(strip) }),
    async 'POST exam'(body) {
      const qs = await questions(body.level), ids = new Set(Array.isArray(body.ids) ? body.ids : []), picked = practice(qs).filter(x => ids.has(x.id)); if (!picked.length) throw new Fail(400, 'No questions were submitted.'); await ready();
      const result = grade(body.level, picked, body.answers || {}); const b = await book(); let newStamps; await store.write(d => { d.put('exams', { id: nextId(d), level: body.level, ts: Date.now(), seconds: body.seconds | 0, result: { ...result, detail: result.detail.map(({ explain, ...x }) => x) } }); newStamps = stampUp(d, b); }); return { ...result, ...(newStamps.length && { newStamps }) };
    },
    async 'POST express/start'(body) { const c = await full(); await ready(); return store.write(d => express.start(raceOf(d), body, c, Date.now(), Fail)); },
    async 'POST express/finish'(body) { const c = await full(), b = await book(); await ready(); return store.write(d => { const done = express.finish(raceOf(d), body, c, Date.now(), Fail), newStamps = stampUp(d, b); return { ...done, wallet: wallet(d), scenes: scenes(d), express: express.medals(d.rows('express').sort((a, b) => (a.scope < b.scope ? -1 : 1))), ...(newStamps.length && { newStamps }) }; }); },
    'GET express/board': () => ({ joined: false, rows: [] }), // there's only one person here
    'GET graded': (_, url) => gradedCall('list', { level: url.searchParams.get('level') }),
    async 'GET graded/result'(_, url) { await ready(); const r = await store.read(d => d.get('exams', +url.searchParams.get('id') || 0)); if (!r?.result.graded) throw new Fail(404, 'That result isn\'t here.'); return lookBack(r, TEST.pool(r.level, await poolsFor(r.level))); },
    'POST graded/start': async body => gradedCall('start', body, body.sound === 'read' ? null : await canPlay()),
    'POST graded/save': body => gradedCall('save', body),
    'POST graded/next': async body => gradedCall('next', body, body.sound === 'read' ? null : await canPlay()),
    'POST graded/finish': body => gradedCall('finish', body),
    // check: only say what's in the file.
    async 'POST restore'(body) {
      const got = readBackup(body.file, m => new Fail(400, m)), { cards, reviews } = got.rows; if (body.check) return { words: cards.filter(c => c.skill === 'recognise').length, answers: reviews.length, exported: got.exported, server: !got.wallet };
      got.book = stampsIn(got, await book()); await ready(); return store.write(d => writes.restore(d, null, null, got));
    },
  };
  return async function answer(method, name, body, url) {
    const key = `${method} ${name}`; if (Object.hasOwn(fixed, key)) return fixed[key](body, url);
    const set = method === 'GET' ? reads : method === 'POST' ? writes : {}; if (!Object.hasOwn(set, name)) throw new Fail(404, 'Not found.');
    await ready(); const b = EARNS.has(name) && await book(); return (set === reads ? store.read : store.write)(async d => { const out = await set[name](d, body, url), newStamps = set === writes && b ? stampUp(d, b) : []; return newStamps.length ? { ...out, newStamps } : out; });
  };
}
