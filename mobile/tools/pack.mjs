// Builds everything the full app carries: the app, the whole course, the recorded voice and sound-by-sound listening. mobile/EDITIONS.md says what goes where.
//   node mobile/tools/pack.mjs [--no-voice] [--out <folder>] [--voice <a voice file you already have>]
// Big files are downloaded once, checked, and kept in mobile/build/cache/. KAKUEKI_VOICE_FILE does the same as --voice.
import { createHash } from 'node:crypto';
import { constants, copyFileSync, cpSync, createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { loadContent, CONTENT, LEVELS, REFERENCE } from '../../server/content.js';
import { problems, readMoves, spokenIds } from '../../server/course.js';
import { voiceKey } from '../../server/recordings.js';
import { QUESTS } from '../../client/quests.js';
import { MANGA } from '../../client/manga-data.js';
import { catalogue } from '../../client/stamp-list.js';
import { ANIME } from '../../client/anime-list.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), BUILD = join(ROOT, 'mobile/build'), CACHE = join(BUILD, 'cache'), text = f => readFileSync(join(ROOT, f), 'utf8'), json = f => JSON.parse(text(f)), mb = n => (n / 1e6).toFixed(1) + ' MB';
const list = (dir, at = '') => readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap(e => (e.isDirectory() ? list(join(dir, e.name), at + e.name + '/') : [{ path: at + e.name, bytes: statSync(join(dir, e.name)).size }]));
// Each change must match exactly once, so a change in the app stops this rather than breaking the bundle quietly.
export const swap = (name, s, a, b) => { if (s.split(a).length !== 2) throw new Error(`${name} has changed. Look at: ${a.slice(0, 70)}`); return s.replace(a, () => b); };
const sum = async path => { const hash = createHash('sha256'); for await (const b of createReadStream(path)) hash.update(b); return hash.digest('hex'); };
const sound = async (path, f) => existsSync(path) && statSync(path).size === f.bytes && await sum(path) === f.sha256;

// A big file, checked every time it's used. mine: a copy that's already on this computer.
async function big(f, name, mine, log) {
  const kept = join(CACHE, name); mkdirSync(CACHE, { recursive: true });
  if (mine) { if (!await sound(mine, f)) throw new Error(`${mine} isn't the file this version needs (${name}).`); return mine; }
  if (await sound(kept, f)) return kept;
  log(`Downloading ${name} (${mb(f.bytes)})…`); const part = kept + '.part'; let out, n = 0;
  try {
    const r = await fetch(f.url, { headers: { 'user-agent': 'kakueki' } }); if (!r.ok) throw new Error(`${new URL(f.url).host} answered ${r.status}`);
    out = await open(part, 'w'); for await (const b of r.body) { n += b.length; if (n > f.bytes) break; await out.write(b); } await out.close(); out = null;
    if (!await sound(part, f)) throw new Error('what arrived is damaged'); renameSync(part, kept); return kept;
  } catch (e) { throw new Error(`Couldn't download ${name}: ${e.message}. Try again.`); } finally { await out?.close(); rmSync(part, { force: true }); }
}

// The course, cut into the pieces the stand-in server hands out. course.json is the little it needs to have in mind all the time.
function putCourse(to, contentDir) {
  const put = (f, x) => writeFileSync(join(to, f), typeof x === 'string' ? x : JSON.stringify(x)), c = loadContent(join(BUILD, 'none'), contentDir), moves = readMoves(contentDir), bad = problems(c, moves); if (bad.length) throw new Error('The course has mistakes in it. ' + bad.slice(0, 3).join('. '));
  for (const d of ['exams', 'strokes', 'server']) mkdirSync(join(to, d), { recursive: true }); put('content.json', c.json); for (const [l, qs] of Object.entries(c.exams)) put(`exams/${l}.json`, qs);
  const { strokes, credit } = json('third_party/kanjivg/strokes.json'), setOf = i => (i.kind === 'kana' ? i.script : i.kind === 'kanji' && i.level);
  for (const set of ['hiragana', 'katakana', ...LEVELS]) put(`strokes/${set}.json`, { credit, strokes: Object.fromEntries(c.items.filter(i => setOf(i) === set && strokes[i.char]).map(i => [i.char, strokes[i.char]])) });
  const endings = { ...Object.fromEntries(ANIME.map(a => [a.id, ['good', 'oops']])), ...Object.fromEntries(MANGA.map(m => [m.id, m.pick ? m.pick.options.map(o => o.end) : ['read']])), ...Object.fromEntries(spokenIds(c).map(id => [id, ['done']])), ...Object.fromEntries(QUESTS.map(q => [q.id, Object.keys(q.endings)])) };
  const examInfo = Object.fromEntries(LEVELS.map(l => [l, (c.exams[l] || []).reduce((a, x) => { const p = (a[x.paper] ??= {}); p[x.section] = (p[x.section] || 0) + 1; return a; }, {})]));
  const at = new Map(c.items.map((i, n) => [i.id, n])); // what My Room counts. Stops name their words by number, which is much shorter
  const rooms = { kinds: c.journeys.map(j => j.kind), stations: c.stations.map(s => [s.line, s.items.map(i => at.get(i))]), quests: QUESTS.map(q => q.id), talks: spokenIds(c) };
  put('course.json', { etag: c.etag, rooms, version: c.course.version, complete: c.complete, items: c.items.map(({ id, kind, level, script }) => ({ id, kind, level, script })), places: c.places.map(p => p.id), stops: c.stations.map(({ id, line, items }) => ({ id, line, items })), journeys: c.journeys.map(j => j.id), endings, moves: [...moves], examInfo });
  put('stamps.json', { list: catalogue(c), stations: c.stations.map(({ line, name, own, items }) => ({ line, name, ...(own && { own }), items })) });
  // The server's own code, as it is. What it takes from files that only run in Node comes from these two instead.
  for (const f of ['fsrs.js', 'progress.js', 'exam.js', 'progress-file.js']) put('server/' + f, text('server/' + f));
  put('server/carried.js', ['shop.js', 'express-rules.js', 'watched-rules.js'].reduce((t, f) => swap('carried.js', t, `'../client/${f}'`, `'../../${f}'`), text('server/carried.js')));
  put('server/content.js', `// Made by mobile/tools/pack.mjs from server/content.js.\nexport const LEVELS = ${JSON.stringify(LEVELS)}, REFERENCE = ${JSON.stringify(REFERENCE)};\n`);
  put('server/recordings.js', `// Made by mobile/tools/pack.mjs from server/recordings.js.\nexport const voiceKey = ${voiceKey};\n`);
}

export async function pack({ out = join(BUILD, 'inside'), voice = true, voicePath = process.env.KAKUEKI_VOICE_FILE, contentDir = CONTENT, log = console.log } = {}) {
  const tmp = out + '.new', { version } = json('package.json'), listening = json('server/listening.json').files, voiceFile = json('server/voice-file.json'); rmSync(tmp, { recursive: true, force: true });
  // Everything is on the device already, so there is no service worker to keep copies.
  cpSync(join(ROOT, 'client'), tmp, { recursive: true, filter: f => !['sw.js', '.DS_Store'].includes(basename(f)) });
  const edit = (f, ...pairs) => writeFileSync(join(tmp, f), pairs.reduce((s, [a, b]) => swap(f, s, a, b), readFileSync(join(tmp, f), 'utf8')));
  edit('app.js', ["if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {});\n", '']);
  edit('index.html', ['<script type="module" src="/app.js"></script>', '<script type="module" src="/local/start.js"></script>\n<script type="module" src="/app.js"></script>']);
  cpSync(join(ROOT, 'mobile/inside'), join(tmp, 'local'), { recursive: true }); putCourse(join(tmp, 'local'), contentDir);
  writeFileSync(join(tmp, 'local/about.json'), JSON.stringify({ version, voice, listening: voice ? listening.map(({ name, bytes, sha256 }) => ({ name, bytes, sha256 })) : [] }));
  if (voice) {
    const put = (from, to) => { mkdirSync(dirname(join(tmp, to)), { recursive: true }); copyFileSync(from, join(tmp, to), constants.COPYFILE_FICLONE); };
    put(await big(voiceFile, voiceFile.file, voicePath && resolve(voicePath), log), 'voice.bin'); for (const f of listening) put(await big(f, f.name, null, log), 'listening/' + f.name);
  }
  const files = list(tmp); writeFileSync(join(tmp, 'files.json'), JSON.stringify({ version, voice, files }, null, 1) + '\n');
  rmSync(out, { recursive: true, force: true }); renameSync(tmp, out); log(`${files.length} files, ${mb(files.reduce((n, f) => n + f.bytes, 0))}, in ${out}`); return { out, files };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { 'no-voice': { type: 'boolean' }, out: { type: 'string' }, voice: { type: 'string' } } });
  await pack({ voice: !v['no-voice'], ...(v.out && { out: resolve(v.out) }), ...(v.voice && { voicePath: v.voice }) }).catch(e => { console.error(e.message); process.exit(1); });
}
