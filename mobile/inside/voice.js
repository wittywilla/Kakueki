// The recorded voice, straight from voice.bin. Only the index is kept in mind (12 bytes a line); each line is read when it's asked for. The format is in server/recordings.js.
import { voiceKey } from './server/recordings.js';
import { CAST } from '../cast.js';
export function createVoice(url, get) {
  let loading = null;
  async function range(from, to) {
    const r = await get(url, { headers: { Range: `bytes=${from}-${to}` } }); if (r.status !== 206) { r.body?.cancel().catch(() => {}); throw new Error(`The voice file answered ${r.status}`); } // never the whole file by mistake
    const b = await r.arrayBuffer(); if (b.byteLength !== to - from + 1) throw new Error('The voice file gave the wrong part'); return b;
  }
  async function load() {
    const head = new DataView(await range(0, 11)), size = head.getUint32(8, true); if (String.fromCharCode(...new Uint8Array(head.buffer, 0, 8)) !== 'KKVOICE1' || !size || size % 12) throw new Error('The voice file is damaged');
    const index = new DataView(await range(12, 11 + size)), n = size / 12, at = new Float64Array(n + 1); at[0] = 12 + size; for (let i = 0; i < n; i++) at[i + 1] = at[i] + index.getUint32(i * 12 + 8, true); return { index, at, n };
  }
  const ready = () => loading ??= load().catch(e => { loading = null; throw e; });
  // The keys are in order, so a line is found in about 16 steps.
  function find({ index, at, n }, key) {
    const hi = parseInt(key.slice(0, 8), 16), lo = parseInt(key.slice(8), 16); let a = 0, b = n - 1;
    while (a <= b) { const m = (a + b) >> 1, x = index.getUint32(m * 12) - hi || index.getUint32(m * 12 + 4) - lo; if (!x) return [at[m], at[m + 1] - 1]; if (x < 0) a = m + 1; else b = m - 1; } return null;
  }
  const where = (v, t, who) => (Object.hasOwn(CAST, who || '') && find(v, voiceKey(t, who))) || find(v, voiceKey(t));
  async function line(text, kana, who) { const v = await ready(), got = where(v, text + (kana ? '|' + kana : ''), who); return got ? range(...got) : null; }
  return Object.assign(line, { has: async () => { const v = await ready(); return (text, who) => !!where(v, text, who); } });
}
