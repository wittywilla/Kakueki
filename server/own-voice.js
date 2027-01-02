// Recordings for the owner's own lessons, and for what they changed in ours. Each is made once by VOICEVOX on this computer, in the same voices and the same way as the course's.
// lessons-voice/<lesson id>/ holds the clips and index.json. lessons-voice/builtin/ has the lines of built-in lessons they changed. A line the course already has always uses ours.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { CAST } from '../client/cast.js';
import { parseTokens, plain, hasJapanese } from '../client/text.js';
import { nextStopText } from '../client/announce.js';
import { voiceKey } from './recordings.js';
import { louder, measure, planLine, sayLine, toMp3 } from './say.js';
import { isOwn } from './own.js';

export const CLIPS = { lines: 600, bytes: 1.5e6, all: 80e6 };
const KANA = /^[ァ-ヶー'\/、]{1,120}$/, bareKey = (text, who) => `${who}|${String(text).replace(/[\s{}]/g, '')}`, is = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
// Every line a lesson can say: [{ key, text, who, read, src }]. who is the speaker's letter in client/cast.js.
export function linesOf({ stop, items = [], talks = [], journeys = [], people = {} }) {
  const out = new Map(), put = (text, { who = 'n', read, src } = {}) => { text = String(text || '').trim(); if (!hasJapanese(text) || text.length > 400) return; if (!is(CAST, who)) who = 'n'; const key = voiceKey(text, who); if (!out.has(key)) out.set(key, { key, text, who, ...(read && { read }), ...(src && { src }) }); };
  const marked = (jp, who) => { if (!jp) return; const src = jp.replace(/[{}]/g, ''), toks = parseTokens(src); put(plain(src), { who, src, read: toks.filter(t => !t.punct).map(t => t.segs.map(s => s.r ?? s.t).join('')).join('') }); };
  for (const i of items) { if (i.word || i.phrase) put(i.word || i.phrase, { read: i.kana }); for (const e of i.examples || []) marked(e.jp); }
  for (const t of talks) { for (const l of t.lines) marked(l.jp, people[l.who]); for (const a of t.also || []) marked(a.jp); }
  for (const j of journeys) for (const s of Object.values(j.scenes)) for (const x of s.steps) { if (x.jp) marked(x.jp); for (const c of x.choices || []) marked(c.jp); }
  if (stop?.jp) put(nextStopText(stop.jp)); return [...out.values()];
}
class Refused extends Error { constructor(status, m) { super(m); this.status = status; } }

export function createOwnVoice({ dataDir, voice, recordings, lessons, changed = () => {}, ffmpeg = 'ffmpeg' }) {
  const root = join(dataDir, 'lessons-voice'), at = (set, ...x) => join(root, set, ...x), setOf = f => (isOwn(f) ? f.slice(4, 10) : 'builtin'), books = new Map(); let job = null;
  const sets = () => (existsSync(root) ? readdirSync(root).filter(s => /^([a-z0-9]{6}|builtin)$/.test(s)) : []);
  // index.json: { v: 1, ts, cast: { letter: letter }, fixes: { key: { kana, with } }, clips: { key: { text, who, with, kana, type, bytes, ms, stamp, shared } } }
  function book(set) { if (!books.has(set)) { let b = null; try { b = JSON.parse(readFileSync(at(set, 'index.json'), 'utf8')); } catch { /* none yet */ } books.set(set, { v: 1, ts: Date.now(), cast: {}, fixes: {}, clips: {}, ...(b?.v === 1 ? b : {}) }); } return books.get(set); }
  function keep(set) { mkdirSync(at(set), { recursive: true }); const f = at(set, 'index.json'); writeFileSync(f + '.new', JSON.stringify(book(set))); renameSync(f + '.new', f); }
  const fileOf = (set, key) => { const c = is(book(set).clips, key) && book(set).clips[key], f = c && at(set, `${key}.${c.type}`); return f && existsSync(f) ? { ...c, f } : null; };
  const wanted = (b, l) => { const fix = is(b.fixes, l.key) ? b.fixes[l.key] : {}; return { with: fix.with || b.cast[l.who] || l.who, kana: fix.kana || '' }; };
  // ours: the course has it. made: ready. old: the speaker or the reading was changed since. none: still to do.
  const stateOf = (set, l) => { if (recordings.has(l.text, null, l.who, true)) return 'ours'; const c = fileOf(set, l.key); if (!c) return 'none'; const w = wanted(book(set), l); return c.with === w.with && c.kana === w.kana ? 'made' : 'old'; };
  function linesFor(file, text) {
    if (isOwn(file)) { const r = lessons.try(file, text ?? lessons.get(file).text); if (!r.stop) throw new Refused(422, 'Finish the lesson first. A few things in it still need fixing.'); return linesOf(r); }
    const { now, was } = lessons.altered(), had = new Set(linesOf(was).map(l => l.key)); return linesOf(now).filter(l => !had.has(l.key));
  }
  const creditOf = (set, keys) => [...new Set(Object.entries(book(set).clips).filter(([k]) => !keys || keys.has(k)).map(([, c]) => 'VOICEVOX:' + CAST[c.with][1]))].join(', ');
  const working = () => job && { set: job.set, total: job.total, done: job.done, failed: job.failed, odd: job.odd, busy: job.busy, error: job.error };
  async function look(file, text) {
    const set = setOf(file), b = book(set), lines = linesFor(file, text).map(l => { const w = wanted(b, l), c = fileOf(set, l.key); return { key: l.key, text: l.text, read: l.read || '', who: l.who, with: w.with, kana: w.kana, state: stateOf(set, l), stamp: c?.stamp || null, ms: c?.ms || 0, odd: !!c?.odd, shared: !!c?.shared }; });
    return { engine: await voice.canMake(), recorded: recordings.ready(), lines, cast: b.cast, credit: creditOf(set, new Set(lines.map(l => l.key))), job: job?.set === set ? working() : null, elsewhere: !!job?.busy && job.set !== set };
  }
  function store(set, l, buf, more) { const m = measure(buf); if (!m) throw new Error('That isn\'t a sound Kakueki can use'); mkdirSync(at(set), { recursive: true }); const old = fileOf(set, l.key), f = at(set, `${l.key}.${m.type}`); writeFileSync(f + '.new', buf); renameSync(f + '.new', f); if (old && old.f !== f) rmSync(old.f, { force: true }); book(set).clips[l.key] = { text: l.text, who: l.who, ...more, ...m, bytes: buf.length, stamp: createHash('sha256').update(buf).digest('hex').slice(0, 8) }; keep(set); }
  async function make(set, l) {
    const w = wanted(book(set), l), id = CAST[w.with][0], { q, odd } = await planLine(voice.ask, id, { ...l, kana: w.kana }), wav = await sayLine(voice.ask, id, { ...l, kana: w.kana }, q); store(set, l, await toMp3(wav, ffmpeg) || louder(wav), { with: w.with, kana: w.kana, ...(odd && { odd }) }); return odd;
  }
  const ready = async () => { if (!await voice.canMake()) throw new Refused(503, 'VOICEVOX isn\'t running on the server\'s computer, so new recordings can\'t be made right now.'); };
  return {
    look,
    // Makes what's missing or out of date, one line at a time. Each is kept as soon as it's done, so stopping loses nothing.
    async start(file, text) {
      if (job?.busy) throw new Refused(409, job.set === setOf(file) ? 'It\'s already making them.' : 'Kakueki is still recording another lesson. Try again when that\'s done.'); await ready(); if (!recordings.ready()) throw new Refused(400, 'Get Kakueki\'s own voice first. It already says every word and sentence in the course, so only the new lines are left to make.'); const set = setOf(file), due = linesFor(file, text).filter(l => ['none', 'old'].includes(stateOf(set, l))); if (due.length > CLIPS.lines) throw new Refused(400, `That's more than ${CLIPS.lines} lines for one lesson.`); if (job?.busy) throw new Refused(409, 'It\'s already making them.');
      const me = job = { set, total: due.length, done: 0, failed: 0, odd: 0, busy: true, stop: false, error: null };
      me.end = (async () => { let bad = 0; for (const l of due) { if (me.stop) break; try { if (await make(set, l)) me.odd++; me.done++; bad = 0; } catch (e) { me.failed++; console.error(`No recording of ${l.text}: ${e.message}`); if (++bad === 3) { me.error = e.code === 'ENOSPC' ? 'There isn\'t enough free space on the server.' : 'VOICEVOX stopped answering. What\'s finished is kept, so you can carry on later.'; break; } } } me.busy = false; if (me.done) changed(); })(); return working();
    },
    async stop() { if (job) { job.stop = true; await job.end; } return working(); }, working,
    // A different speaker for everyone with this voice, or for one line. kana is the exact melody, in the engine's own notation: ア'メ.
    cast(file, who, to) { if (!is(CAST, who) || !is(CAST, to)) throw new Refused(400, 'There\'s no such voice.'); const b = book(setOf(file)); if (to === who) delete b.cast[who]; else b.cast[who] = to; keep(setOf(file)); return { ok: true }; },
    async fix(file, text, key, { kana = '', with: to = '' }) {
      if (job?.busy) throw new Refused(409, 'Wait until the recordings are done, or stop them first.'); if (kana && !KANA.test(kana)) throw new Refused(400, 'A reading can only have kana in it.'); if (to && !is(CAST, to)) throw new Refused(400, 'There\'s no such voice.'); const set = setOf(file), l = linesFor(file, text).find(l => l.key === key); if (!l) throw new Refused(404, 'That line isn\'t in the lesson any more.'); if (stateOf(set, l) === 'ours') throw new Refused(400, 'The course says this line already, so it stays the same everywhere.'); await ready();
      const b = book(set), old = b.fixes[key]; if (kana || (to && to !== (b.cast[l.who] || l.who))) b.fixes[key] = { ...(kana && { kana }), ...(to && { with: to }) }; else delete b.fixes[key];
      try { await make(set, l); } catch (e) { if (old) b.fixes[key] = old; else delete b.fixes[key]; throw new Refused(422, 'VOICEVOX couldn\'t say it that way. Check the reading and try again.'); } changed(); return look(file, text);
    },
    // How the engine means to say a line, phrase by phrase: [{ beats: ['ア','メ'], drop: 1 }]. drop is the beat the voice falls after.
    async melody(file, text, key) { await ready(); const set = setOf(file), l = linesFor(file, text).find(l => l.key === key); if (!l) throw new Refused(404, 'That line isn\'t in the lesson any more.'); const w = wanted(book(set), l), { q } = await planLine(voice.ask, CAST[w.with][0], { ...l, kana: w.kana }); return { phrases: q.accent_phrases.map(p => ({ beats: p.moras.map(m => m.text), drop: p.accent, pause: !!p.pause_mora })) }; },
    clip(file, key) { const c = fileOf(setOf(file), String(key)); return c ? { type: c.type === 'mp3' ? 'audio/mpeg' : 'audio/wav', body: readFileSync(c.f) } : null; },
    // For a shared file: only what this lesson says, with who said it.
    pack(file, text) { const set = setOf(file), keys = new Set(linesFor(file, text).map(l => l.key)), b = book(set), lines = Object.keys(b.clips).filter(k => keys.has(k) && fileOf(set, k)).map(k => { const { text, who, with: to, kana } = b.clips[k]; return { text, who, with: to, kana, data: readFileSync(fileOf(set, k).f).toString('base64') }; }); return { credit: creditOf(set, keys), lines }; },
    // One recording out of a shared file. It has to be a line of this lesson, in a voice we know, and a sound of a sensible size and length.
    take(file, text, c) {
      const set = setOf(file), l = linesFor(file, text).find(l => l.text === c?.text && l.who === c?.who), no = m => { throw new Refused(400, m); }; if (set === 'builtin') no('Only a lesson of your own can come with recordings.'); if (!l) no('That recording isn\'t for a line in this lesson.'); if (!is(CAST, c.with) || (c.kana && !KANA.test(c.kana))) no('That recording doesn\'t say whose voice it is.'); if (typeof c.data !== 'string' || c.data.length > CLIPS.bytes * 1.4 || !/^[A-Za-z0-9+/]+=*$/.test(c.data)) no('That recording is too big.');
      const buf = Buffer.from(c.data, 'base64'), m = measure(buf); if (!m) no('That isn\'t a sound Kakueki can use.'); if (buf.length > CLIPS.bytes || m.ms < 60 || m.ms > Math.min(40000, 3000 + l.text.length * 700)) no('That recording is too long for its line.'); if (stateOf(set, l) === 'ours') return { ok: true, had: true }; const b = book(set); if (Object.values(b.clips).reduce((n, x) => n + x.bytes, 0) + buf.length > CLIPS.all) no('That\'s too much sound for one lesson.');
      if (c.with !== (b.cast[l.who] || l.who) || c.kana) b.fixes[l.key] = { ...(c.kana && { kana: c.kana }), with: c.with }; else delete b.fixes[l.key]; store(set, l, buf, { with: c.with, kana: c.kana || '', shared: true }); return { ok: true };
    },
    settled: () => changed(),
    // Everything recorded, for the app: { said: { "n|猫です": stamp }, credits: { lesson id: credit } }. The oldest lesson wins if two say the same line.
    said() { const out = { said: {}, credits: {} }; for (const set of sets().sort((a, b) => book(a).ts - book(b).ts)) { for (const [k, c] of Object.entries(book(set).clips)) { const n = bareKey(c.text, c.who); if (!is(out.said, n) && fileOf(set, k)) out.said[n] = c.stamp; } const c = creditOf(set); if (c && set !== 'builtin') out.credits[set] = c; } return out; },
    read(text, who) { const key = [voiceKey(text, is(CAST, who) ? who : 'n'), voiceKey(text)]; for (const k of key) for (const set of sets().sort((a, b) => book(a).ts - book(b).ts)) { const c = fileOf(set, k); if (c) return { type: c.type === 'mp3' ? 'audio/mpeg' : 'audio/wav', body: readFileSync(c.f), own: true }; } return null; },
    size: () => sets().reduce((n, s) => n + readdirSync(at(s)).reduce((m, f) => m + statSync(at(s, f)).size, 0), 0),
  };
}
