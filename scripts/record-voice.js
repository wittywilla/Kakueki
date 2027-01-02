// Records every line of the course with VOICEVOX running on this computer, then packs the clips into the one file servers download.
//   node scripts/record-voice.js [--list file] [--only file] [--limit n] [--redo] [--pack] [--engine http://127.0.0.1:50021]
// Needs ffmpeg. Only new lines are recorded, so it can be stopped and started again. --redo records again the lines beat.js puts right. --only records just the lines whose keys start a line of that file, such as one made with --list. Clips are kept in voice/clips/.
import { execFile } from 'node:child_process'; import { promisify } from 'node:util';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { fixed, oneBeat, plan, spelled } from '../server/beat.js'; import { loadContent } from '../server/content.js'; import { parseTokens } from '../client/text.js'; import { voiceLines, toKata } from './voice-lines.js'; import { CAST } from '../client/cast.js'; import { packVoice } from '../server/recordings.js';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), CLIPS = join(root, 'voice/clips'), run = promisify(execFile);
const args = process.argv.slice(2), opt = n => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined), engine = opt('--engine') || 'http://127.0.0.1:50021', VOICES = Object.fromEntries(Object.entries(CAST).map(([k, [id]]) => [k, id]));
const lines = await voiceLines(loadContent('/nonexistent')); console.log(`${lines.size} lines`);
if (args.includes('--list')) { writeFileSync(opt('--list') || '/dev/stdout', [...lines].map(([k, l]) => [k, l.who, l.text, l.read || '', l.kana || ''].join('\t')).join('\n')); process.exit(); }

// How the engine would say it against how the course says it is read, with spelling differences that sound the same ironed out.
const ROW = { ア: 'アカサタナハマヤラワガザダバパャァ', イ: 'イキシチニヒミリギジビピィ', ウ: 'ウクスツヌフムユルグズブプュゥ', エ: 'エケセテネヘメレゲゼデベペェ', オ: 'オコソトノホモヨロゴゾドボポョォ' }, vowel = ch => Object.keys(ROW).find(v => ROW[v].includes(ch));
const sound = s => { let o = ''; for (let ch of toKata(String(s)).replace(/ヲ/g, 'オ').replace(/ヅ/g, 'ズ').replace(/ヂ/g, 'ジ').replace(/ヘ/g, 'エ').replace(/ハ/g, 'ワ').replace(/[^ァ-ヶー]/g, '')) { const v = vowel(o.at(-1)); if (ch === 'ー' && v) ch = v; if (ch === 'ウ' && v === 'オ') ch = 'オ'; if (ch === 'イ' && v === 'エ') ch = 'エ'; o += ch; } return o; };
const post = async (path, q, body) => { const r = await fetch(engine + path + '?' + new URLSearchParams(q), { method: 'POST', ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), signal: AbortSignal.timeout(90000) }); if (!r.ok) throw new Error(path + ' ' + r.status); return r; };
const ask = (text, id) => plan(post, id, text), heard = q => sound(q.accent_phrases.flatMap(p => p.moras.map(m => m.text)).join(''));
const odd = [];
async function record(key, l) {
  const file = join(CLIPS, key.slice(0, 1), key + '.mp3'), again = args.includes('--redo') && !l.kana && ((l.read || l.text).length < 3 || spelled(l.text) !== l.text || spelled(l.read || '') !== (l.read || '')); if (existsSync(file) && !again) return false; const id = VOICES[l.who]; let q = await ask(l.text, id);
  if (l.kana) q.accent_phrases = await (await post('/accent_phrases', { speaker: id, is_kana: 'true', text: l.kana })).json();
  else if (l.read && heard(q) !== sound(l.read)) {
    let best = null; // spell out as few words as it takes for the reading to come out right
    if (l.src) { const toks = parseTokens(l.src), say = (t, k) => k ? t.segs.map(s => s.r ?? s.t).join('') : t.surface, kanji = toks.map((t, i) => (!t.punct && t.segs.some(s => s.r) ? i : -1)).filter(i => i >= 0), spell = set => toks.map((t, i) => say(t, set.has(i))).join('');
      for (const i of kanji) { const x = await ask(spell(new Set([i])), id); if (heard(x) === sound(l.read)) { best = x; break; } } if (!best) { const x = await ask(spell(new Set(kanji)), id); if (heard(x) === sound(l.read)) best = x; } }
    else { const x = await ask(l.read.replace(/(?<=^ひと)は(?=こ)/, 'ハ'), id); if (heard(x) === sound(l.read)) best = x; }
    if (best) q = best; else odd.push([l.text, l.read, heard(q)].join('  '));
  }
  const short = l.kana ? null : await oneBeat(post, id, l.text, q); if (again && !short && !fixed.has(q) && existsSync(file)) return false;
  const wav = short || Buffer.from(await (await post('/synthesis', { speaker: id }, q)).arrayBuffer()); mkdirSync(dirname(file), { recursive: true });
  const p = run('ffmpeg', ['-v', 'error', '-y', '-i', 'pipe:0', '-af', 'volume=6dB,alimiter=limit=0.7:level=false', '-ar', '24000', '-ac', '1', '-b:a', '40k', '-map_metadata', '-1', '-f', 'mp3', file + '.part']); p.child.stdin.end(wav); await p; renameSync(file + '.part', file); return true;
}
const only = opt('--only') && new Set(readFileSync(opt('--only'), 'utf8').split('\n').map(l => l.split('\t')[0]));
const jobs = [...lines].filter(([k]) => !only || only.has(k)).slice(0, +opt('--limit') || undefined), total = jobs.length; let made = 0, n = 0, failed = 0;
await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift());) { try { if (await record(...j)) made++; } catch (e) { failed++; console.log('failed', j[1].text, e.message); } if (!(++n % 500)) console.log(`${n} of ${total}`); } }));
if (odd.length) console.log(`${odd.length} readings to check by hand:\n` + odd.join('\n'));
console.log(`Recorded ${made}, already had ${total - made - failed}, failed ${failed}.`);
if (args.includes('--pack') && !failed) console.log(packVoice(CLIPS, [...lines.keys()], join(root, 'voice')));
process.exitCode = failed ? 1 : 0;
