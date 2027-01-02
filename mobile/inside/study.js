// What server/index.js does for one learner, with the same rules and the same answers. mobile/test/inside.test.js sends both the same requests and compares.
import { review } from './server/fsrs.js';
import { progress } from './server/progress.js';
import { grade, strip, practice, spoken, lookBack } from './server/exam.js';
import { TEST, ORDER, ALL, graded } from './server/overall.js';
import { LEVELS } from './server/content.js';
import { SHOP, WORN, EARN, MILESTONES, GOAL, GOAL_POINTS } from '../shop.js';
import { CREDITS } from '../cast.js';
import { digest } from '../secret.js';
import { borrowed, fromServer, guess, isLocked, keepLocked, leaves, met, settingLock, show, stricter, tidy, waitLeft, FREE, OPEN, SAY } from '../locks.js';
import { allowed, combine, markOf, nothing, pointsOf, readBackup, settle, some, sum, FORMAT, KINDS } from './server/carried.js';
import { addProgress,  KEEP, noteOf, readProgress, undoProgress } from './server/progress-file.js';
import { event, left, newId, out, replace, take, wanted, KEY } from './server/follow.js';
import { earned } from '../stamp-rules.js';
import { pictureId } from '../stamp-format.js';
import { combineStamps, copyOf, plainPng, readStamps, renamed } from '../stamp-sync.js';
import * as express from '../express-host.js';
import { TIERS, LINE_TIMES } from '../express-rules.js';
import { earnedBy, tallyOf, tidyRoom } from '../room-rules.js';
import { rowOf, shape, AT_ONCE, MOST_WATCHED } from '../watched-rules.js';
const DAY = 86400000, UNCHECKED = new Set(['settings', 'erase', 'stamps/picture']);
const SYNCED = ['cards', 'reviews', 'journeys', 'scenes', 'watched', 'writing', 'wallet', 'exams', 'express', 'rooms'];
const EARNS = new Set(['reviews', 'tap', 'writing', 'scenes', 'journeys']);
export class Fail extends Error { constructor(status, msg, more) { super(msg); this.status = status; this.more = more; } }

// course: local/course.json. about: local/about.json. file(name) reads another file from local/. store: store.js. heard: says whether a line is recorded.
export function createStudy({ course, about, file, store, heard }) {
  // The lessons in use: this app's own, or a server's customized ones while it's connected to one.
  let content, moves, stories, served = null; const own = course, exams = new Map(), follow = s => { served = s || null; course = s ? { ...s.course, examInfo: own.examInfo, gradedInfo: own.gradedInfo } : own; content = { ...course, byId: new Map([...course.items, ...(course.places || []).map(id => ({ id, kind: 'place' }))].map(i => [i.id, i])) }; moves = new Map(course.moves); stories = new Set(course.journeys); whole = null; }; let whole = null; follow(null);
  const questions = async level => { if (!LEVELS.includes(level) || !Object.keys(course.examInfo[level]).length) throw new Fail(404, 'No questions for that level yet.'); if (!exams.has(level)) exams.set(level, await file(`exams/${level}.json`)); return exams.get(level); };
  // Express challenges need the whole course, which is only read when someone races.
  const full = () => whole ??= (served ? Promise.resolve(JSON.parse(served.content)) : file('content.json')).then(c => ({ ...c, byId: new Map(c.items.map(i => [i.id, i])) })).catch(e => { whole = null; throw e; });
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
      if (out.sitting) d.put('sittings', out.sitting); if (!out.row) return out.reply; const row = { id: nextId(d), ...out.row }; d.put('exams', row); d.drop('sittings', { level }); if (goodDay(body.day)) tapIn(d, body.day); const reply = out.reply(row.id), newStamps = press(d, b); return newStamps.length ? { ...reply, newStamps } : reply;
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

  // ---- parental controls: the same rules and answers as server/parental.js ----
  // The PIN opens things for this page only, and only in memory, so opening the app again locks them.
  let openTo = 0; const openFor = () => { const n = openTo - Date.now(); return n > 0 && n <= OPEN ? n : 0; }, HEX = /^[0-9a-f]{64}$/, SALT = /^[0-9a-f]{32}$/;
  const need = (d, lock) => { if (isLocked(d.controls, lock) && !openFor()) throw new Fail(423, SAY.need, { need: 'pin', lock }); }, must = (body, ...keys) => { for (const k of keys) if (!(k === 'salt' ? SALT : HEX).test(body[k] || '')) throw new Fail(400, SAY.missing); };
  const view = d => ({ ...show(d.controls, openFor(), Date.now()), ...(d.controls && { salt: d.controls.salt }), ...(d.controls?.code && openFor() > 0 && { codeHash: d.controls.code }) }), pinHash = key => digest('pin:' + key), codeHash = key => digest('code:' + key);
  // A wrong guess has to be saved, so it's an answer and not an error, which would undo the whole turn. Null means the PIN was right.
  function check(d, key) {
    const c = d.controls; if (!c) throw new Fail(409, SAY.off); if (borrowed(c)) throw new Fail(409, SAY.ask, { borrowed: true }); const g = guess(c, Date.now()); if (g.wait) { d.set('controls', { ...c, ...g.next }); return new Fail(429, SAY.wait(g.wait), { wait: g.wait }); }
    if (HEX.test(key || '') && pinHash(key) === c.pin) { if (c.wrong || c.until) d.set('controls', { ...c, wrong: 0, until: 0 }); return null; }
    d.set('controls', { ...c, ...g.next }); const wait = waitLeft(g.next, Date.now()); return new Fail(403, wait ? SAY.wait(wait) : SAY.wrong(FREE + 1 - g.next.wrong), { wait });
  }
  const pick = (d, body) => d.set('controls', { ...d.controls, ...tidy({ locks: body.locks ?? d.controls.locks, most: body.most === undefined ? d.controls.most : body.most, topics: body.topics ?? d.controls.topics }) });
  const control = {
    'controls/on'(d, body) { must(body, 'salt', 'key'); const lent = borrowed(d.controls); if (d.controls && !lent) throw new Fail(409, SAY.on); const code = HEX.test(body.recovery || '') ? codeHash(body.recovery) : HEX.test(body.codeHash || '') ? body.codeHash : null; if (!code && !lent) throw new Fail(400, SAY.missing); d.set('controls', { salt: body.salt, pin: pinHash(body.key), code, ...(lent ? stricter(d.controls, body) : tidy(body)), by: 'self', since: Date.now(), wrong: 0, until: 0 }); openTo = Date.now() + OPEN; return view(d); },
    'controls/need'(d, body) { need(d, String(body.lock)); return { ok: true, on: !!d.controls }; },
    'controls/open'(d, body) { const no = check(d, body.key); if (no) return no; openTo = Date.now() + OPEN; return view(d); },
    'controls/close'(d) { openTo = 0; return view(d); },
    'controls/change'(d, body) {
      if (!d.controls) throw new Fail(409, SAY.off); need(d, 'controls'); if (body.next === undefined) { pick(d, body); return view(d); }
      must(body, 'salt', 'next'); const no = check(d, body.key); if (no) return no; d.set('controls', { ...d.controls, salt: body.salt, pin: pinHash(body.next), ...(HEX.test(body.recovery || '') && { code: codeHash(body.recovery) }) }); openTo = Date.now() + OPEN; return view(d);
    },
    'controls/off'(d, body) { const no = check(d, body.key); if (no) return no; d.set('controls', null); openTo = 0; return view(d); },
    'controls/stricter'(d, body) { if (!d.controls) throw new Fail(409, SAY.off); pick(d, stricter(d.controls, body)); return view(d); },
    'controls/forgot'(d, body) { must(body, 'code', 'salt', 'key', 'recovery'); if (!d.controls) throw new Fail(409, SAY.off); if (codeHash(body.code) !== d.controls.code) throw new Fail(403, SAY.code); d.set('controls', { ...d.controls, salt: body.salt, pin: pinHash(body.key), code: codeHash(body.recovery), wrong: 0, until: 0 }); openTo = Date.now() + OPEN; return view(d); },
  };

  // My Room: what's been earned, and how everything is arranged. server/rooms.js does the same.
  // The lessons can change while the app is open, when a server has its own.
  let counted = null, of = null; const counting = () => { if (of === course) return counted; of = course; const k = course.rooms || { kinds: [], stations: [], quests: [], talks: [] }; return counted = { byId: content.byId, stations: k.stations.map(([line, items]) => ({ line, items: items.map(n => course.items[n]?.id) })), journeys: course.journeys.map((id, n) => ({ id, kind: k.kinds[n] })), quests: new Set(k.quests), talks: new Set(k.talks) }; }, free = new Set(SHOP.filter(x => x.price === 0).map(x => x.id));
  const tally = d => { const from = new Set(d.brought), own = n => d.rows(n).filter(r => !from.has(markOf[n](r))); return tallyOf({ cards: d.rows('cards'), journeys: own('journeys').map(j => j.id), scenes: own('scenes'), exams: d.rows('exams').length, writing: own('writing').length, answers: d.count, days: d.rows('wallet').filter(r => r.key.startsWith('tap:')).length }, counting()); }; // what came from a progress file earns nothing until it's done here
  const rooms = d => d.rows('rooms').sort((a, b) => (a.place < b.place ? -1 : 1)).map(({ place, name, look, things, ts }) => ({ place, name, look, things, ts }));
  const keep = (d, body, ts) => { const owned = new Set(wallet(d).owned), r = tidyRoom(body, id => free.has(id) || owned.has(id)); if (r && ts >= (d.get('rooms', r.place)?.ts || 0)) d.put('rooms', { ...r, ts }); return !!r; };
  const grant = d => { const y = tally(d), fresh = earnedBy(y).filter(id => { const isNew = !d.get('wallet', 'gift:' + id); credit(d, 'gift:' + id, 0); return isNew; }); return { fresh, tally: y }; };
  // After two lots of progress were put together: an arrangement that came along keeps only what's owned here.
  const onlyOwned = d => { const owned = new Set(wallet(d).owned); for (const r of rooms(d)) { const t = tidyRoom(r, id => free.has(id) || owned.has(id)); if (!t) d.drop('rooms', r); else if (JSON.stringify([t.name, t.look, t.things]) !== JSON.stringify([r.name, r.look, r.things])) d.put('rooms', { ...t, ts: r.ts }); } };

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
  const book = () => pages ??= file('stamps.json').then(({ list, stations }) => ({ list, known: new Map(list.map(s => [s.id, s])), about: { stations, items: course.items } })).catch(e => { pages = null; throw e; }); let pages = null, newly = [];
  const meet = (d, item, ts) => { const was = d.get('met', item); if (!was || ts < was.ts) d.put('met', { item, ts }); };
  const press = (d, b) => {
    const from = new Set(d.brought), own = n => () => d.rows(n).filter(r => !from.has(markOf[n](r))); // what came from a progress file earns nothing until it's done here
    const met = d.rows('met'), have = new Map(d.rows('stamps').map(r => [r.id, r.ts])), rows = n => () => d.rows(n), got = earned(b.list, { scenes: own('scenes'), journeys: own('journeys'), exams: rows('exams'), writing: own('writing'), days: () => d.rows('wallet').filter(r => r.key.startsWith('tap:')).map(r => r.key.slice(4)), met: () => new Map(met.map(r => [r.item, r.ts])) }, have, b.about);
    for (const r of got) d.put('stamps', { ...r, stamp: copyOf(b.known.get(r.id)) }); return got;
  };
  // ownStamps: what this server's owner made, kept from the last sync, and any others that came along with a book.
  const shown = async (d, b) => { const rows = d.rows('stamps').sort((x, y) => (x.id < y.id ? -1 : 1)), own = (d.link && await d.more('ownStamps')) || { server: null, name: '', list: [], secret: 0 }, has = new Set(own.list.map(s => s.id)); return { stamps: Object.fromEntries(rows.map(r => [r.id, r.ts])), ownStamps: { ...own, list: [...own.list, ...rows.filter(r => !b.known.has(r.id) && r.stamp && !has.has(r.id)).map(r => r.stamp)] } }; };
  // Puts another book into this one. Nothing is ever lost, and the earlier date stays.
  const paste = (d, b, got) => { for (const r of combineStamps(d.rows('stamps'), renamed(got.stamps, moves))) if (d.get('stamps', r.id)?.ts !== r.ts) d.put('stamps', { ...r, stamp: r.stamp || (b.known.has(r.id) ? copyOf(b.known.get(r.id)) : null) }); for (const [id, png] of got.pictures) d.put('stampPictures', { id, png }); };
  // Takes the server's copy of everything. A new server's book takes the place of this one: the server was given these stamps when the two were merged. After a reset, nothing stays.
  const knows = a => a?.counts?.stamps !== undefined, clean = (d, { link, pages, keep, book }) => { if (keep === 'wipe' || ((book || (link?.url && (link.url !== d.link?.url || link.user !== d.link?.user))) && knows(pages.at(-1)))) d.clear(['stamps', 'stampPictures']); };
  const ready = () => started ??= book().then(b => store.write(async d => {
    if (d.link?.using) follow(await d.more('served')); if (!d.settings) d.set('settings', { course: course.version }); if (d.course !== course.etag) { await carry(d); d.set('course', course.etag); }
    if (d.count && !d.rows('met').length) for (const r of await d.answers()) meet(d, r.item, r.ts); newly = press(d, b); // from before the app had stamps like these
  })).catch(e => { started = null; throw e; }); let started = null;

  // While a server is connected, everything that's finished is also put on a list for it, in the same transaction.
  const note = (d, kind, body, at) => { const t = d.touched(); if (d.link && KINDS.has(kind) && t.length) d.put('out', { n: d.rows('out').reduce((n, e) => Math.max(n, e.n), 0) + 1, ...event(kind, body, t, at) }); };
  // What follow.js needs to know about this device. answers: the answers it's about to ask for.
  const device = (d, answers, before) => ({
    get link() { return d.link; }, setLink: l => d.set('link', l), events: () => d.rows('out').sort((a, b) => a.n - b.n), setEvent: e => d.put('out', e), dropEvent: e => d.drop('out', e), touched: list => [...new Map(list.flatMap(e => e.touched).map(t => [t.join('\n'), t])).values()],
    row(tab, key) { if (tab === 'settings') return d.settings; if (tab === 'reviews') return answers.get(key); if (tab === 'exams') { const e = d.rows('exams').find(e => KEY.exams(e) === key); if (!e) return undefined; const { id, ...r } = e; return r; } if (tab === 'brought') return d.brought.includes(key) ? { mark: key } : undefined; return d.get(tab, ...key.split('\n')); },
    family(told) { const c = met(d.controls, told); if (c === d.controls) return false; d.set('controls', c); return true; },
    put(tab, r, guards = []) { if (tab === 'brought') return d.set('brought', [...new Set([...d.brought, r.mark])].sort()); if (tab === 'settings') return d.set('settings', fromServer(d.controls, guards, d.settings, r)); if (tab === 'reviews') { meet(d, r.item, r.ts); if (answers.has(r.id)) d.again(r); else d.put(tab, r); return void answers.set(r.id, r); } d.put(tab, tab === 'exams' ? { id: d.rows('exams').find(e => KEY.exams(e) === KEY.exams(r))?.id ?? d.rows('exams').reduce((n, e) => Math.max(n, e.id), 0) + 1, ...r } : r); },
    drop(tab, key) { if (tab === 'brought') return d.set('brought', d.brought.filter(m => m !== key)); if (tab === 'reviews') { d.lose(key); return void answers.delete(key); } const r = tab === 'exams' ? d.rows('exams').find(e => KEY.exams(e) === key) : d.get(tab, ...key.split('\n')); if (r) d.drop(tab, r); },
    clear() { d.clear([...SYNCED, 'met']); d.set('brought', []); answers.clear(); }, setOwn: own => d.putMore('ownStamps', own), counts: () => ({ ...Object.fromEntries(SYNCED.map(t => [t, t === 'reviews' ? d.count : d.rows(t).length])), brought: d.brought.length }), backup(id, how) { if (before) d.keep([{ id, ts: Date.now(), how, file: before.file }, ...before.kept].slice(0, 3)); },
  });

  const mineOf = async d => sum(await rowsOf(d), course.lessons);
  // Everything here, in the shape carried.js combines.
  const rowsOf = async d => ({ cards: d.rows('cards'), reviews: await d.answers(), journeys: d.rows('journeys'), scenes: d.rows('scenes'), watched: d.rows('watched'), writing: d.rows('writing'), wallet: d.rows('wallet'), express: d.rows('express'), rooms: d.rows('rooms'), exams: d.rows('exams'), brought: d.brought });
  const courseFor = { stops: course.stops, kind: id => content.byId.get(id)?.kind, story: id => stories.has(id), ending: (id, end) => Object.hasOwn(course.endings, id) && course.endings[id].includes(end) };
  const mine = d => ({ cards: d.rows('cards'), writing: d.rows('writing'), journeys: d.rows('journeys'), scenes: d.rows('scenes'), settings: d.settings }), lastLoad = ([n]) => (n ? { id: n.id, ts: n.ts, from: n.from, new: n.new, better: n.better } : null);
  const reads = {
    erase: d => ({ reset: { mode: 'self', request: null }, delete: { mode: 'self', request: null }, has: numbers(d, d.count), backups: { daily: false, days: null, other: false }, wipes: true }),
    controls: d => view(d),
    async load(d) { return { last: lastLoad(await d.loads()) }; },
    async join(d) { const kept = await d.kept(); return { join: 1, name: '', version: about.version, mine: await mineOf(d), kept: kept.map(({ id, ts, how }) => ({ id, ts, how })) }; },
    async 'join/kept'(d, _, url) { const k = (await d.kept()).find(k => k.id === url.searchParams.get('id')); if (!k) throw new Fail(404, 'That backup is gone.'); return k.file; },
    async sync(d) { return { link: d.link, waiting: left(device(d, new Map())), rev: d.rev, mine: await mineOf(d), kept: (await d.kept()).map(({ id, ts, how }) => ({ id, ts, how })) }; },
    async 'sync/line'(d, _, url) { return { data: await d.more('line:' + url.searchParams.get('key')) || null }; },
    // Pictures of stamps that this device hasn't fetched yet.
    async 'sync/pictures'(d) { const { ownStamps } = await shown(d, await book()); return { want: wanted([...ownStamps.list, ...d.rows('stamps').map(r => r.stamp)], id => !!d.get('stampPictures', id)) }; },
    content: () => served?.content || null,
    async state(d) {
      const b = await book(), newStamps = newly.splice(0), now = Date.now(), cards = d.rows('cards'), rows = await d.since(now - 120 * DAY), seen = rows.filter(r => r.ts > now - 30 * DAY && r.gap !== null && r.gap >= 1); // real recall: first answers given at least a day after the previous one
      return {
        now, era: d.era || '', user: { name: '', owner: false, desktop: false, inside: true }, settings: d.settings, cards, progress: progress(content, cards, now), wallet: wallet(d), rooms: rooms(d), recall: { n: seen.length, ok: seen.filter(r => r.rating > 1).length },
        reviews: rows.map(r => [r.ts, r.gap === null && r.skill === 'recognise' ? 1 : 0, r.rating]), journeys: Object.fromEntries(d.rows('journeys').map(({ id, best, total, times }) => [id, { best, total, times }])), scenes: scenes(d), watched: shape(d.rows('watched')), express: express.medals(d.rows('express').sort((a, b) => (a.scope < b.scope ? -1 : 1))), courseError: null, controls: view(d), ...await shown(d, b), ...(newStamps.length && { newStamps }),
        writing: Object.fromEntries(d.rows('writing').map(({ item, ...w }) => [item, w])),
        exams: d.rows('exams').filter(e => !e.result.graded).sort((a, b) => b.ts - a.ts).slice(0, 50).map(({ id, level, ts, seconds, result: r }) => ({ id, level, ts, seconds, right: r.right, count: r.count, estimate: r.estimate, missed: r.detail.filter(x => !x.ok).map(x => x.id) })), examInfo: course.examInfo, gradedInfo: course.gradedInfo,
        graded: TEST.standings(resultsOf(d).filter(r => r.result.graded), d.rows('sittings')),
      };
    },
    // The same file a server gives, plus the wallet, which here has no other copy.
    async export(d) {
      const b = await book();
      return { app: 'Kakueki', format: FORMAT, version: about.version, exported: new Date().toISOString(), settings: d.settings, cards: d.rows('cards'), reviews: await d.answers(), journeys: d.rows('journeys'), exams: d.rows('exams').map(({ level, ts, seconds, result }) => ({ level, ts, seconds, result: JSON.stringify(result) })), scenes: scenes(d), watched: d.rows('watched').sort((a, b) => (a.id + ' ' + a.what < b.id + ' ' + b.what ? -1 : 1)), writing: d.rows('writing'), express: d.rows('express'), rooms: rooms(d), stamps: d.rows('stamps').map(({ id, ts, stamp }) => ({ id, ts, ...(!b.known.has(id) && stamp && { stamp }) })), stampPictures: Object.fromEntries(d.rows('stampPictures').map(p => [p.id, p.png])), wallet: d.rows('wallet'), ...(d.brought.length && { brought: d.brought }) };
    },
    async stamps(d) { return shown(d, await book()); },
  };
  const numbers = (d, count) => ({ words: d.rows('cards').filter(c => c.skill === 'recognise').length, answers: count, days: d.rows('wallet').filter(w => w.key.startsWith('tap:')).length, stories: d.rows('journeys').length + new Set(d.rows('scenes').map(s => s.id)).size, writing: d.rows('writing').length, tests: d.rows('exams').length, races: d.rows('express').length, reports: 0 });
  // Nobody signs in here, so there's no password to ask for. The page asks for a word to be typed instead. Backups made here go too, and so does the connection to a server, or its copy would come straight back.
  // While a server is connected, the page resets that server's copy and this device then takes it (client/erase.js), so this is only for erasing what's here.
  const PLACES = ['start', 'line'], erasing = {
    reset(d) { const set = { ...d.settings }; for (const k of PLACES) delete set[k]; for (const k of WORN) if (set[k] && !SHOP.some(x => x.type === k && x.id === set[k] && x.price === 0)) delete set[k]; empty(d); d.set('settings', set); return fresh(d); },
    delete(d) { empty(d); d.set('settings', { course: course.version }); d.set('controls', null); return fresh(d); },
  }, fresh = d => { const era = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''); d.set('era', era); return { done: true, era }; };
  const empty = d => { d.clear(); const { settings, controls } = d; d.forget(); follow(null); d.set('settings', settings); d.set('controls', controls); d.set('course', course.etag); };
  const writes = {
    erase(d, body) { if (!Object.hasOwn(erasing, body.what) || body.sure !== true) throw new Fail(400, 'Something was missing from that. Nothing was erased.'); need(d, body.what); return erasing[body.what](d); },
    ...control,
    async 'sync/link'(d, body) { if (leaves(d.link, body.link)) need(d, 'server'); if (body.link === null) { for (const e of d.rows('out')) d.drop('out', e); d.set('link', null); d.putMore('served', null); d.putMore('ownStamps', null); follow(null); return { link: null }; } d.set('link', { ...d.link, ...body.link }); return { link: d.link }; },
    'sync/out': d => (d.link ? out(device(d, new Map())) : { body: null }),
    async 'sync/in'(d, { answer }) { if (!d.link) return { left: 0 }; const had = new Map(); for (const r of answer.rows?.reviews || []) { const a = await d.answer(r.id); if (a) had.set(a.id, a); } for (const [tab, key] of answer.gone || []) if (tab === 'reviews') { const a = await d.answer(key); if (a) had.set(key, a); } return take(device(d, had), answer); },
    async 'sync/take'(d, body) { if (leaves(d.link, body.link)) need(d, 'server'); if (body.rev !== undefined && body.rev !== d.rev) throw new Fail(409, 'Something was saved on this device meanwhile.'); const any = !['skip', 'wipe'].includes(body.keep) && some(await rowsOf(d)), before = any && { file: await reads.export(d), kept: await d.kept() }; if (body.keep === 'wipe') d.keep([]); clean(d, body); return replace(device(d, new Map(), before), { ...body, keep: any, id: body.id || newId() }); },
    async 'sync/use'(d, body) { const s = body.tag ? { tag: body.tag, course: body.course, content: body.content } : null; d.putMore('served', s); d.set('link', { ...d.link, using: body.tag || '' }); follow(s); if (d.course !== course.etag) { await carry(d); d.set('course', course.etag); } return { ok: true }; },
    'sync/picture'(d, { id, png }) { if (!pictureId(id || '')) throw new Fail(400, 'That isn\'t a picture.'); try { plainPng(png); } catch { throw new Fail(400, 'That isn\'t a picture.'); } d.put('stampPictures', { id, png }); return { ok: true }; },
    'sync/line'(d, body) { d.putMore('line:' + body.key, body.data); return { ok: true }; },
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
      need(d, 'level');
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
      if (thing.earn && !mine) throw new Fail(400, 'This one is earned, so it can\'t be bought.');
      if (!mine && thing.price) { if (w.points < thing.price) throw new Fail(400, `You need ${thing.price - w.points} more points.`); credit(d, 'buy:' + thing.id, -thing.price); }
      if (WORN.includes(thing.type)) d.set('settings', { ...d.settings, [thing.type]: thing.id }); return { wallet: wallet(d), settings: d.settings };
    },
    gifts(d) { return { ...grant(d), wallet: wallet(d) }; },
    room(d, body) { const now = Date.now(); if (!keep(d, body, Math.min(now, Number.isFinite(body.ts) && body.ts > 0 ? Math.round(body.ts) : now))) throw new Fail(400, 'There\'s no such place.'); return { rooms: rooms(d) }; },
    settings(d, body) { const set = Object.fromEntries(allowed(body)), next = { ...d.settings, ...set }, lock = body.synced !== true && settingLock(d.controls, d.settings, set); if (lock) need(d, lock); d.set('settings', body.synced === true && !openFor() ? keepLocked(d.controls, d.settings, next) : next); return d.settings; },
    journeys(d, body) {
      if (!stories.has(body.id)) throw new Fail(404, 'No such story.'); const best = Math.max(0, Math.min(99, body.score | 0)), total = Math.max(0, Math.min(99, body.total | 0)), j = d.get('journeys', body.id), better = !j || best * Math.max(j.total, 1) >= j.best * Math.max(total, 1);
      d.put('journeys', { id: body.id, best: better ? best : j.best, total: better ? total : j.total, times: (j?.times || 0) + 1, last: Date.now() }); done(d, 'j:' + body.id); return { ok: true };
    },
    // Takes the place of everything that's here. Anything wrong with the file stops it before the first change.
    async restore(d, _, __, got) {
      need(d, 'restore');
      const worn = {}; d.clear(); for (const [n, rows] of Object.entries(got.rows)) for (const r of rows) d.put(n, r); d.set('brought', got.brought);
      if (!got.wallet) { for (const day of got.days) credit(d, 'tap:' + day, EARN.tap); for (const day of got.goals) credit(d, 'goal:' + day, GOAL_POINTS); for (const r of got.rows.scenes) if (r.id !== 'express') credit(d, `scene:${r.id}:${r.ending}`, EARN.ending); for (const r of got.rows.express) TIERS.slice(0, r.tier + 1).forEach(t => credit(d, `express:${r.scope}:${t.id}`, t.points * (r.scope.startsWith('line:') ? LINE_TIMES : 1))); rewards(d); }
      // What was earned is counted again, so an old file from a server, which has no wallet, still fills the room with everything but what was bought.
      await carry(d); if (!got.wallet) grant(d); onlyOwned(d); const { owned } = wallet(d); for (const x of SHOP) if (WORN.includes(x.type) && got.settings[x.type] === x.id && (x.price === 0 || owned.includes(x.id))) worn[x.type] = x.id;
      d.set('settings', { course: course.version, ...Object.fromEntries(allowed(got.settings)), ...worn }); d.set('course', course.etag); apart(d); const b = await book();
      for (const r of got.rows.reviews) meet(d, moves.get(r.item) ?? r.item, r.ts); paste(d, b, got.book); newly = press(d, b); return { ok: true };
    },
  };
  // A file or a backup has taken the place of everything here, so this device and its server no longer match. They choose which to keep before anything syncs again.
  const apart = d => { if (d.link) { for (const e of d.rows('out')) d.drop('out', e); d.set('link', { ...d.link, state: 'apart', why: 'undone' }); } };
  // Bringing progress back from a server. The same rules as the server's own POST /api/join, and a copy of what was here stays too.
  async function bring(body) {
    const { id, how } = body, got = readBackup(body.file, m => new Fail(400, m)), b = await book(); got.book = readStamps(got.stamps, { known: b.known, redraw: plainPng, fail: got.broken }); if (!/^[\w-]{8,64}$/.test(id || '') || !['combine', 'replace'].includes(how)) throw new Fail(400, 'Something was missing from that. Nothing has changed.'); await ready();
    return store.write(async d => {
      const kept = await d.kept(); if (kept.some(k => k.id === id)) return { ok: true, mine: await mineOf(d), again: true }; if (how === 'replace') need(d, 'restore');
      const was = await rowsOf(d), from = how === 'replace' ? nothing() : was, rows = combine(from, got, { moves });
      if (some(was)) d.keep([{ id, ts: Date.now(), how, file: await reads.export(d) }, ...kept].slice(0, 3)); if (how === 'replace') { d.clear([...SYNCED, 'met']); apart(d); }
      for (const [n, list] of Object.entries(rows)) { if (n === 'brought') continue; const had = new Set(from[n]); for (const r of list) if (!had.has(r)) { d.put(n, r); if (n === 'reviews') meet(d, r.item, r.ts); } } d.set('brought', rows.brought); paste(d, b, got.book); newly = press(d, b);
      grant(d); onlyOwned(d); const next = settle(d.settings, got.settings, d.rows('wallet'), how === 'replace'); d.set('settings', openFor() ? next : keepLocked(d.controls, d.settings, next));
      return { ok: true, mine: sum(rows, course.lessons) }; // stamps stay, whichever progress was chosen
    });
  }
  // A progress file, by the server's own rules: server/PROGRESS-FILE.md.
  async function load(body) {
    const { id } = body; if (!body.check && !/^[\w-]{8,64}$/.test(id || '')) throw new Fail(400, 'Something was missing from that. Nothing has changed.'); await ready();
    const had = await store.read(d => d.loads()); if (!body.check && had.some(n => n.id === id)) return { ok: true, again: true, last: lastLoad(had) };
    const file = readProgress(body.file, m => new Fail(400, m)), plan = d => addProgress(mine(d), file, courseFor, { moves }); if (body.check) return store.read(d => plan(d).summary);
    return store.write(async d => {
      need(d, 'restore'); const add = plan(d), list = await d.loads(); if (!add.summary.changes) return { ok: true, summary: add.summary, last: lastLoad(list) }; const note = noteOf(id, Date.now(), add, d.brought), next = [note, ...list].slice(0, KEEP);
      for (const [n, rows] of Object.entries(add.put)) for (const r of rows) d.put(n, r); d.set('settings', { ...d.settings, ...add.settings }); d.set('brought', [...new Set([...d.brought, ...add.marks])].sort()); d.keepLoads(next); apart(d); return { ok: true, summary: add.summary, last: lastLoad(next) };
    });
  }
  const undoLoad = async body => { await ready(); return store.write(async d => {
    need(d, 'restore'); const [note, ...rest] = await d.loads(); if (!note || note.id !== body.id) throw new Fail(404, 'There\'s nothing to undo here any more.'); const back = undoProgress(mine(d), note), gone = new Set(back.marks);
    for (const [n, rows] of Object.entries(back.drop)) for (const r of rows) d.drop(n, r); for (const [n, rows] of Object.entries(back.put)) for (const r of rows) d.put(n, r); d.set('settings', back.settings); d.set('brought', d.brought.filter(m => !gone.has(m))); d.keepLoads(rest); apart(d); return { ok: true, stayed: back.stay, last: lastLoad(rest) };
  }); };
  const fixed = {
    'POST load': body => load(body),
    'POST load/undo': body => undoLoad(body),
    'POST join': body => bring(body),
    'POST sync/undo': async body => { await ready(); const k = (await store.read(d => d.kept())).find(k => k.id === body.id); if (!k) throw new Fail(404, 'That backup is gone.'); return bring({ id: newId(), how: 'replace', file: JSON.stringify(k.file) }); },
    'GET status': () => ({ user: { name: '', inside: true }, needsSetup: false, signup: false, version: about.version }),
    'GET voices': () => ({ voices: about.voice ? [{ id: 0, name: 'Kakueki\'s own voice', credit: CREDITS, recorded: true }] : [], listen: false }),
    'GET listening': () => ({ ready: about.listening.length > 0, available: about.listening.length > 0, busy: false, bytes: about.listening.reduce((n, f) => n + f.bytes, 0), version: '1', files: about.listening, done: 0, error: null }),
    'GET exam': async (_, url) => ({ questions: practice(await questions(url.searchParams.get('level'))).map(strip) }),
    async 'POST exam'(body) {
      const qs = await questions(body.level), ids = new Set(Array.isArray(body.ids) ? body.ids : []), picked = practice(qs).filter(x => ids.has(x.id)); if (!picked.length) throw new Fail(400, 'No questions were submitted.'); await ready();
      const result = grade(body.level, picked, body.answers || {}); const kept = { ...result, detail: result.detail.map(({ explain, ...x }) => x) };
      const b = await book(); let newStamps; await store.write(d => { const e = { id: nextId(d), level: body.level, ts: Date.now(), seconds: body.seconds | 0, result: kept }; d.put('exams', e); note(d, 'exam', { level: body.level, ids: picked.map(x => x.id), answers: body.answers || {}, seconds: e.seconds, result: kept }, e.ts); newStamps = press(d, b); }); return { ...result, ...(newStamps.length && { newStamps }) };
    },
    async 'POST express/start'(body) { const c = await full(); await ready(); return store.write(d => express.start(raceOf(d), body, c, Date.now(), Fail)); },
    async 'POST express/finish'(body) { const c = await full(), b = await book(); await ready(); return store.write(d => { const was = d.get('runs', String(body.id)), run = body.run || (was?.spec && { scope: was.scope, ...was.spec }), got = express.finish(raceOf(d), body, c, Date.now(), Fail); note(d, 'express/finish', { ...body, run }); const newStamps = press(d, b); return { ...got, wallet: wallet(d), scenes: scenes(d), express: express.medals(d.rows('express').sort((a, b) => (a.scope < b.scope ? -1 : 1))), ...(newStamps.length && { newStamps }) }; }); },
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
      { const b = await book(); got.book = readStamps(got.stamps, { known: b.known, redraw: plainPng, fail: got.broken }); } await ready(); return store.write(d => writes.restore(d, null, null, got));
    },
  };
  return async function answer(method, name, body, url) {
    const key = `${method} ${name}`; if (Object.hasOwn(fixed, key)) return fixed[key](body, url);
    const set = method === 'GET' ? reads : method === 'POST' ? writes : {}; if (!Object.hasOwn(set, name)) throw new Fail(404, 'Not found.');
    await ready(); const b = set === writes && EARNS.has(name) && await book(); return (set === reads ? store.read : store.write)(async d => {
      // The same rule as the server's: nothing from before a reset is saved. What's synced is checked by the server, by copy.
      if (set === writes && !UNCHECKED.has(name) && !/^(controls|sync)\//.test(name) && body.era !== undefined && body.era !== (d.era || '')) throw new Fail(409, 'Your progress was reset or put back to an earlier point, so what this page was saving is out of date. Reload Kakueki to carry on.', { reset: true });
      const got = await set[name](d, body, url); if (set === writes) note(d, name, body); const newStamps = b ? press(d, b) : []; return newStamps.length ? { ...got, newStamps } : got;
    }).then(out => { if (out instanceof Fail) throw out; return out; });
  };
}
