// Makes every file in client/sounds/library/ and the list in client/sound-list.js, and measures them. It never plays anything.
//   node scripts/sounds.js ORIGINALS [REPORT.json]
//   node scripts/sounds.js --only NAME,NAME   makes just these, which must be from sound-kit.js, and leaves the rest as they are. No recordings needed.
// ORIGINALS is a folder with the recordings as they were downloaded, and records.json, which says where each came from. Needs ffmpeg.
import { execFileSync, spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { mkdirSync, readFileSync, writeFileSync, rmSync, statSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { KIT, FESTIVAL, RATE } from './sound-kit.js'; import { CUTS, GROUPS, QUIET, VARY } from './sound-cuts.js'; import { level, peakOf, crest, silence } from './sound-measure.js';
const [from, report, part] = process.argv.slice(2), TEAM = 8, root = new URL('..', import.meta.url).pathname.replaceAll('%20', ' '), out = join(root, 'client/sounds/library'), tmp = join(tmpdir(), 'kk-sounds-' + process.pid), only = from === '--only' ? report.split(',') : null, records = only ? {} : JSON.parse(readFileSync(join(from, 'records.json'), 'utf8'));
mkdirSync(out, { recursive: true }); mkdirSync(tmp, { recursive: true });
const CHUO = { title: 'Train on the Chūō line', by: 'Toshinori baba', license: 'Public domain', page: 'https://commons.wikimedia.org/wiki/File:Sound_of_a_MoHa_201_series_electric_multiple_unit_train_on_the_Ch%C5%AB%C5%8D_Main_Line_(Ochanomizu%E2%80%93Yotsuya),_Tokyo,_Japan_-_20101010.ogg', checked: '2027-01-01' };
const ff = (args, input) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { input, maxBuffer: 1 << 29 }), floats = b => new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3)));
const read = (file, at = 0, secs) => floats(ff(['-ss', String(at), ...(secs ? ['-t', String(secs)] : []), '-i', file, '-map', '0:a:0', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-']));
function biquad(d, kind, hz, q = .707) { const w = 2 * Math.PI * hz / RATE, a = Math.sin(w) / 2 / q, c = Math.cos(w), s = kind === 'low' ? 1 - c : 1 + c, b0 = s / 2 / (1 + a), b1 = (kind === 'low' ? s : -s) / (1 + a), a1 = -2 * c / (1 + a), a2 = (1 - a) / (1 + a); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return d.map(x => { const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }); }
// Starts where the sound starts, and ends where it has faded away.
function trim(d) { const p = peakOf(d); let a = 0, b = d.length - 1; while (a < b && Math.abs(d[a]) < p * .02) a++; while (b > a && Math.abs(d[b]) < p * .004) b--; return d.slice(Math.max(0, a - RATE * .004 | 0), Math.min(d.length, b + RATE * .01 | 0)); }
const fade = (d, up, down) => { const a = up * RATE, b = down * RATE; return d.map((v, i) => v * Math.min(1, (i + 1) / a) * Math.min(1, (d.length - 1 - i) / b)); };
// The end is mixed into the beginning, so a background goes round without a seam.
function round(d, secs = 1.2) { const n = secs * RATE | 0, len = d.length - n; return d.slice(0, len).map((v, i) => i < n ? v * Math.sqrt(i / n) + d[len + i] * Math.sqrt(1 - i / n) : v); }
// Sharp knocks are held down a little, so they aren't louder than they measure.
function hold(d, top) { const g = new Float32Array(d.length).fill(1), look = .003 * RATE | 0; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > top) { const want = top / a; for (let j = Math.max(0, i - look); j <= i; j++) g[j] = Math.min(g[j], want); } } let now = 1; return d.map((v, i) => { now = g[i] < now ? g[i] : now + (g[i] - now) * .0006; return v * now; }); }
const groupOf = Object.fromEntries(Object.entries(GROUPS).flatMap(([g, ns]) => ns.split(' ').map(n => [n, g]))), rows = [], stats = [];
// A team of eight shares the work, and each hands its part back.
const all = Object.keys(groupOf); if (only) for (const n of only) if (!KIT[n] || !groupOf[n]) throw Error(n + " isn't in both sound-kit.js and GROUPS");
if (part === undefined && !only) {
  const parts = await Promise.all(Array.from({ length: TEAM }, (_, k) => new Promise((ok, no) => { const p = spawn(process.execPath, [fileURLToPath(import.meta.url), from, '', String(k)], { stdio: ['ignore', 'pipe', 'inherit'] }); let t = ''; p.stdout.on('data', d => (t += d)); p.on('close', c => (c ? no(Error('part ' + k + ' failed')) : ok(JSON.parse(t)))); })));
  const done = new Map(parts.flat().map(x => [x.row.name, x])); for (const n of all) if (done.has(n)) { rows.push(done.get(n).row); stats.push(done.get(n).stat); } else { console.log('nothing makes ' + n); process.exitCode = 1; }
}
for (const [i, name] of all.entries()) { if (only ? !only.includes(name) : part === undefined || i % TEAM !== +part) continue;
  const cut = CUTS[name], loop = groupOf[name] === 'Background'; let d;
  if (!cut && !KIT[name]) continue;
  if (!cut) { d = biquad(KIT[name](), 'low', 6500); }
  else {
    const r = records[cut.as || name], src = cut.own ? join(root, cut.own) : join(from, r.file);
    d = Float32Array.from([].concat(...(cut.parts || [[cut.at, cut.secs]]).map(([at, secs]) => [...fade(read(src, at, secs), .004, cut.out ?? .06)])));
    d = biquad(biquad(d, 'high', cut.high || 110), 'high', cut.high || 110); d = biquad(biquad(d, 'low', cut.low || 7000), 'low', cut.low || 7000);
    if (loop) { d = round(d); if (name === 'festival') { const f = FESTIVAL(), k = 10 ** ((-29 - level(d)) / 20), m = 10 ** ((-25 - level(f)) / 20); d = f.map((v, i) => v * m + d[i % d.length] * k); } }
  }
  if (!loop) d = fade(trim(d), cut?.in || .004, Math.min(cut?.out ?? .04, d.length / RATE / 3));
  const want = loop ? -27 : -20 + (QUIET[name] || 0), top = loop ? .5 : .6; for (let k = 0; k < 4; k++) { const g = 10 ** ((want - level(d)) / 20); d = d.map(v => v * g); if (peakOf(d) <= top) break; d = hold(d, top); }
  const len = d.length, lead = .1 * RATE; if (loop) d = Float32Array.from([...d.slice(-lead), ...d, ...d.slice(0, lead)]); // see around() in client/sound.js
  const wav = join(tmp, name + '.f32'), mp3 = join(out, name + '.mp3'); writeFileSync(wav, Buffer.from(d.buffer, d.byteOffset, d.byteLength));
  ff(['-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', wav, '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'libmp3lame', ...(loop ? ['-b:a', '48k'] : ['-q:a', '6']), '-write_xing', '1', '-id3v2_version', '0', mp3]);
  const back = read(mp3), secs = +(len / RATE).toFixed(4), high = biquad(biquad(back, 'high', 5000), 'high', 5000), rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
  stats.push({ name, group: groupOf[name], recorded: !!cut, secs, backSecs: +(back.length / RATE).toFixed(3), bytes: statSync(mp3).size, peakDb: +(20 * Math.log10(peakOf(back))).toFixed(1), loudest: +level(back).toFixed(1), startMs: +(silence(back) * 1000).toFixed(0), clipped: back.filter(v => Math.abs(v) >= .99).length, highs: +(20 * Math.log10(rms(high) / rms(back) + 1e-6)).toFixed(1), crest: +crest(back).toFixed(1), seam: loop ? +Math.abs(back[lead] - back[lead + len]).toFixed(3) : undefined });
  const r = cut && (cut.own ? CHUO : records[cut.as || name]); rows.push({ name, group: groupOf[name], secs, ...(VARY.has(name) && { vary: 1 }), ...(r && { title: r.title.replace(/\.[a-z0-9]+$/i, ''), by: r.by || r.author, license: r.license === 'CC0' ? 'CC0 1.0' : r.license, from: r.page, checked: r.checked }) });
}
rmSync(tmp, { recursive: true }); if (part !== undefined) { process.stdout.write(JSON.stringify(rows.map((row, i) => ({ row, stat: stats[i] })))); process.exit(); }
if (only) { const { SOUNDS } = await import('../client/sound-list.js'), made = new Map(rows.map(r => [r.name, r])), had = new Map(SOUNDS.map(r => [r.name, r])); rows.splice(0, rows.length, ...all.map(n => made.get(n) || had.get(n)).filter(Boolean)); console.log(stats); }
writeFileSync(join(root, 'client/sound-list.js'), `// Every sound in client/sounds/library/. Made by scripts/sounds.js: change scripts/sound-cuts.js or scripts/sound-kit.js, not this.\n// Ones with no "from" were made by the Kakueki contributors, with the tones in scripts/sound-kit.js, and are CC BY-SA 4.0. The credits in the app and in CREDITS.md come from here.\nexport const SOUNDS = [\n${rows.map(r => '  ' + JSON.stringify(r).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\w+: )/g, ', ') + ',').join('\n')}\n];\n`);
const sw = join(root, 'client/sw.js'), shell = readFileSync(sw, 'utf8').replace(/ '\/sounds\/library\/[\w-]+\.mp3',/g, '').replace("'/sounds/depart.mp3',", m => m + rows.map(r => ` '/sounds/library/${r.name}.mp3',`).join('')); writeFileSync(sw, shell);
if (report && !only) writeFileSync(report, JSON.stringify(stats, null, 1));
console.log(`${stats.length} sounds, ${(stats.reduce((s, x) => s + x.bytes, 0) / 1024).toFixed(0)} KB`);
