// Speech. The recorded voice (recordings.js) says everything in the course. Two optional local services add to it: VOICEVOX (or an engine with the same API) says anything else, and whisper.cpp's server listens.
import { CAST, CREDITS } from '../client/cast.js';
import { oneBeat, plan, spelled } from './beat.js';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';

// These voices ask for permission first when a company is involved, for commercial use, or for games. Kakueki leaves them out so nobody has to ask.
// Terms: https://github.com/VOICEVOX/voicevox_vvm/blob/main/TERMS.txt (checked December 2026)
const NEEDS_PERMISSION = new Set([
  '4f51116a-d9ee-4516-925d-21f183e2afad', // 青山龍星
  '9f3ee141-26ad-437e-97bd-d22298d02ad2', // もち子さん
  '0f56c2f2-644c-49c9-8989-94e11f7129d0', // 後鬼
  '044830d2-f23b-44d6-ac0d-b5d733caa900', // No.7
  '0ebe2c7d-96f3-4f0e-a2e3-ae13fe27c403', // Voidoll
  '0156da66-4300-474a-a398-49eb2e8dd853', // ぞん子
  '462cd6b4-c088-42b0-b357-3816e24f112e', // ユーレイちゃん
]);
const CREDIT = { 里石ユカ: '里石ユカ（つぼみ）' }; // credited differently from the name the engine gives

export const RECORDED = 0; // the recorded voice's id. The engine's own ids are left as they are, and 四国めたん's plain style is 2.
export function createVoice({ ttsUrl, sttUrl, dataDir, recordings }) {
  const cache = join(dataDir, 'voice'), busy = new Map(); let voices = null, checked = 0, own = () => null;
  // The voice program can close a connection just as it's used again. Asking once more is safe, and saves the line.
  const go = (url, opt, ms) => fetch(url, { ...opt, signal: AbortSignal.timeout(ms) }), call = async (url, opt = {}, ms = 20000) => { const r = await go(url, opt, ms).catch(e => { if (e.name !== 'TypeError') throw e; return go(url, opt, ms); }); if (!r.ok) throw new Error(`Voice engine answered ${r.status}`); return r; };
  const list = async () => [...(recordings?.ready() ? [{ id: RECORDED, name: 'Kakueki\'s own voice', credit: CREDITS, recorded: true }] : []), ...(await engineVoices())];
  async function engineVoices() {
    if (!ttsUrl) return []; if (voices && Date.now() - checked < (voices.length ? 30000 : 3000)) return voices; // ask again soon while the engine starts
    checked = Date.now();
    try { voices = (await (await call(ttsUrl + '/speakers', {}, 5000)).json()).filter(s => !NEEDS_PERMISSION.has(s.speaker_uuid)).map(s => ({ name: s.name, credit: 'VOICEVOX:' + (CREDIT[s.name] || s.name), id: (s.styles.find(x => x.name === 'ノーマル') || s.styles[0]).id })); } catch { voices = []; }
    return voices;
  }
  // The recordings answer first, unless another voice was chosen. A line that isn't recorded, such as one from a changed lesson, goes to the engine if there is one.
  async function speak({ text, kana, voice, speed, role }) {
    const recorded = async () => { const b = await recordings?.read(text, kana, role); return b && { type: 'audio/mpeg', body: b }; };
    // Ours come first in the speaker's own voice, then the owner's recordings, then ours in the main voice. So nothing in a lesson someone added can change how the course sounds.
    if (voice === RECORDED) { const mine = kana || recordings?.has(text, null, role, true) ? null : own(text, role), r = mine || await recorded(); if (r) return r; }
    if (!ttsUrl || !(await engineVoices()).length) { const r = await recorded(); if (r) return r; throw recordings?.ready() ? Object.assign(new Error('Not recorded'), { status: 404 }) : Object.assign(new Error('No voice engine'), { status: 503 }); }
    if (voice === RECORDED) { voice = (Object.hasOwn(CAST, role || '') ? CAST[role] : CAST.n)[0]; speed = 1; } // the app sets the recorded voice's speed as it plays
    return { type: 'audio/wav', body: await synth({ text, kana, voice, speed }) };
  }
  // kana uses the engine's accent notation (ハ'シ), so the pitch exercises play exactly the melody being taught.
  async function synth({ text, kana, voice, speed }) {
    const vs = await engineVoices();
    const id = vs.some(v => v.id === voice) ? voice : vs[0].id, key = createHash('sha256').update(JSON.stringify([text, kana, id, speed, ...(text.length < 3 || spelled(text) !== text ? ['beat'] : [])])).digest('hex'), file = join(cache, key + '.wav');
    try { return await readFile(file); } catch {}
    if (!busy.has(key)) busy.set(key, (async () => {
      const ask = (path, query, body) => call(ttsUrl + path + '?' + new URLSearchParams(query), { method: 'POST', ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) }, 60000), q = await plan(ask, id, text);
      if (kana) q.accent_phrases = await (await ask('/accent_phrases', { speaker: id, is_kana: 'true', text: kana })).json();
      q.speedScale = speed; const wav = (!kana && await oneBeat(ask, id, text, q)) || Buffer.from(await (await ask('/synthesis', { speaker: id }, q)).arrayBuffer());
      await mkdir(cache, { recursive: true }); await writeFile(file + '.part', wav); await rename(file + '.part', file); return wav;
    })().finally(() => busy.delete(key)));
    return busy.get(key);
  }
  // Recordings are passed to the local recogniser and never written to disk here.
  async function listen(wav) {
    if (!sttUrl) throw Object.assign(new Error('No speech recogniser'), { status: 503 });
    const form = new FormData(); form.set('file', new Blob([wav], { type: 'audio/wav' }), 'speech.wav'); form.set('language', 'ja'); form.set('response_format', 'json'); form.set('temperature', '0');
    return String((await (await call(sttUrl + '/inference', { method: 'POST', body: form }, 60000)).json()).text || '').trim();
  }
  // Any answer at all means the recogniser is running.
  const hears = async () => { if (!sttUrl) return false; try { await fetch(sttUrl, { signal: AbortSignal.timeout(1500) }); return true; } catch { return false; } };
  const ask = (path, query, body) => call(ttsUrl + path + '?' + new URLSearchParams(query), { method: 'POST', ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) }, 90000);
  return { ask, canMake: async () => (await engineVoices()).length > 0, lend: fn => { own = fn; }, list, speak, listen, hears, canListen: !!sttUrl, setUp: { speak: !!ttsUrl, listen: !!sttUrl } };
}
