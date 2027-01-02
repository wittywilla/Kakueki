// How one line becomes a recording. The course's own recorder (scripts/record-voice.js) and the lesson maker both use this, so they sound the same.
import { spawn } from 'node:child_process';
import { parseTokens } from '../client/text.js';
import { fixed, oneBeat, plan } from './beat.js';

export const toKata = s => s.replace(/[ぁ-ゖ]/g, x => String.fromCharCode(x.charCodeAt(0) + 96));
// How the engine would say it against how the course says it is read, with spelling differences that sound the same ironed out.
const ROW = { ア: 'アカサタナハマヤラワガザダバパャァ', イ: 'イキシチニヒミリギジビピィ', ウ: 'ウクスツヌフムユルグズブプュゥ', エ: 'エケセテネヘメレゲゼデベペェ', オ: 'オコソトノホモヨロゴゾドボポョォ' }, vowel = ch => Object.keys(ROW).find(v => ROW[v].includes(ch));
export const sound = s => { let o = ''; for (let ch of toKata(String(s)).replace(/ヲ/g, 'オ').replace(/ヅ/g, 'ズ').replace(/ヂ/g, 'ジ').replace(/ヘ/g, 'エ').replace(/ハ/g, 'ワ').replace(/[^ァ-ヶー]/g, '')) { const v = vowel(o.at(-1)); if (ch === 'ー' && v) ch = v; if (ch === 'ウ' && v === 'オ') ch = 'オ'; if (ch === 'イ' && v === 'エ') ch = 'エ'; o += ch; } return o; };
const heard = q => sound(q.accent_phrases.flatMap(p => p.moras.map(m => m.text)).join(''));
// post(path, query, body) asks the engine. l is { text, read, src, kana }: what's said, how it should be read, the same with readings marked, and the exact melody if someone chose it.
// Gives back the engine's plan, and odd when the reading still isn't what it should be.
export async function planLine(post, id, l) {
  const ask = text => plan(post, id, text); let q = await ask(l.text), odd = false;
  if (l.kana) q.accent_phrases = await (await post('/accent_phrases', { speaker: id, is_kana: 'true', text: l.kana })).json();
  else if (l.read && heard(q) !== sound(l.read)) {
    let best = null; // spell out as few words as it takes for the reading to come out right
    if (l.src) { const toks = parseTokens(l.src), say = (t, k) => k ? t.segs.map(s => s.r ?? s.t).join('') : t.surface, kanji = toks.map((t, i) => (!t.punct && t.segs.some(s => s.r) ? i : -1)).filter(i => i >= 0), spell = set => toks.map((t, i) => say(t, set.has(i))).join('');
      for (const i of kanji) { const x = await ask(spell(new Set([i]))); if (heard(x) === sound(l.read)) { best = x; break; } } if (!best) { const x = await ask(spell(new Set(kanji))); if (heard(x) === sound(l.read)) best = x; } }
    else { const x = await ask(l.read.replace(/(?<=^ひと)は(?=こ)/, 'ハ')); if (heard(x) === sound(l.read)) best = x; }
    if (best) q = best; else odd = true;
  }
  return { q, odd, heard: heard(q), corrected: fixed.has(q) };
}
export const sayLine = async (post, id, l, q) => (l.kana ? null : await oneBeat(post, id, l.text, q)) || Buffer.from(await (await post('/synthesis', { speaker: id }, q)).arrayBuffer());

// The same loudness and size as the course's recordings. Gives back null if ffmpeg isn't on this computer.
export const toMp3 = (wav, cmd = 'ffmpeg') => new Promise((yes, no) => {
  const k = spawn(cmd, ['-v', 'error', '-i', 'pipe:0', '-af', 'volume=6dB,alimiter=limit=0.7:level=false', '-ar', '24000', '-ac', '1', '-b:a', '40k', '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', 'pipe:1'], { stdio: ['pipe', 'pipe', 'ignore'] }), out = [];
  k.on('error', e => (e.code === 'ENOENT' ? yes(null) : no(e))); k.stdout.on('data', b => out.push(b)); k.on('close', c => (c ? no(new Error('ffmpeg stopped')) : yes(Buffer.concat(out)))); k.stdin.on('error', () => {}); k.stdin.end(wav);
});
// Without ffmpeg: the same lift, kept under the same ceiling, as a plain WAV.
export function louder(wav) {
  const at = wav.indexOf('data', 12, 'latin1') + 8, rate = wav.readUInt32LE(24), n = (wav.length - at) >> 1, out = Buffer.alloc(44 + n * 2); let top = 1; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(wav.readInt16LE(at + i * 2))); const by = Math.min(2, 0.7 * 32767 / top);
  out.write('RIFF', 0, 'latin1'); out.writeUInt32LE(36 + n * 2, 4); out.write('WAVEfmt ', 8, 'latin1'); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(rate, 24); out.writeUInt32LE(rate * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36, 'latin1'); out.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) out.writeInt16LE(Math.round(wav.readInt16LE(at + i * 2) * by), 44 + i * 2); return out;
}
// Looks at a sound that may have come from a stranger. Only two exact shapes get through: a plain 16-bit mono WAV, or an MP3 that's nothing but whole frames. Gives back { type, ms } or null.
const RATES = [22050, 24000, 16000], BITS = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
export function measure(b) {
  if (!Buffer.isBuffer(b) || b.length < 100) return null;
  if (b.toString('latin1', 0, 4) === 'RIFF') { const rate = b.readUInt32LE(24), n = b.readUInt32LE(40); return b.readUInt32LE(4) === b.length - 8 && b.toString('latin1', 8, 16) === 'WAVEfmt ' && b.readUInt32LE(16) === 16 && b.readUInt16LE(20) === 1 && b.readUInt16LE(22) === 1 && [16000, 22050, 24000, 44100, 48000].includes(rate) && b.readUInt32LE(28) === rate * 2 && b.readUInt16LE(32) === 2 && b.readUInt16LE(34) === 16 && b.toString('latin1', 36, 40) === 'data' && n === b.length - 44 && n % 2 === 0 ? { type: 'wav', ms: Math.round(n / 2 / rate * 1000) } : null; }
  let at = 0, ms = 0; while (at < b.length) { if (at + 4 > b.length || b[at] !== 0xff || (b[at + 1] & 0xfe) !== 0xf2) return null; const bits = BITS[b[at + 2] >> 4], rate = RATES[(b[at + 2] >> 2) & 3]; if (!bits || !rate || b[at + 3] >> 6 !== 3) return null; at += Math.floor(72000 * bits / rate) + ((b[at + 2] >> 1) & 1); ms += 576000 / rate; } return at === b.length ? { type: 'mp3', ms: Math.round(ms) } : null;
}
