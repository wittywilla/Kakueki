// Recordings for the owner's own lessons, made by a stand-in for VOICEVOX. Nothing here makes a sound.
import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto'; import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { createApp } from '../server/index.js'; import { packVoice, voiceKey } from '../server/recordings.js'; import { louder, measure, toMp3 } from '../server/say.js'; import { linesOf } from '../server/own-voice.js'; import { CAST } from '../client/cast.js';
const K = s => createHash('sha256').update(s).digest('hex'), as = (name, pw) => ({ name, salt: K('s' + pw).slice(0, 32), key: K(pw), recovery: K('r' + pw) });
const temps = [], temp = () => { const d = mkdtempSync(join(tmpdir(), 'kk-sound-')); temps.push(d); return d; }; after(() => { for (const d of temps) rmSync(d, { recursive: true, force: true, maxRetries: 5 }); });
// A hum, as the 16-bit mono WAV the engine sends. Each voice hums at its own height.
const hum = (seconds, pitch = 200, rate = 24000) => { const n = Math.round(seconds * rate), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i * pitch * 2 * Math.PI / rate) * 9000), 44 + i * 2); return b; };
async function engine(t) {
  const e = { said: [], off: false, slow: 0 }, moras = s => [...s.replace(/[^ァ-ヶー]/g, '')].map(text => ({ text, consonant_length: 0.05, vowel_length: 0.1 })), kata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96));
  const s = createServer(async (req, res) => { const u = new URL(req.url, 'http://x'), q = Object.fromEntries(u.searchParams), parts = []; for await (const b of req) parts.push(b); const body = parts.length ? JSON.parse(Buffer.concat(parts)) : null, json = x => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(x)); if (e.off) return res.writeHead(500).end(); if (e.drop && u.pathname === '/synthesis' && (e.drop = !e.dropped)) { e.dropped = true; return req.socket.destroy(); } if (e.slow) await new Promise(r => setTimeout(r, e.slow));
    if (u.pathname === '/speakers') return json(Object.values(CAST).map(([id, name]) => ({ name, speaker_uuid: 'x' + id, styles: [{ name: 'ノーマル', id }] }))); if (u.pathname === '/audio_query') return json({ text: q.text, speedScale: 1, prePhonemeLength: 0.1, accent_phrases: [{ moras: moras(kata(q.text)).length ? moras(kata(q.text)) : moras('アイウ'), accent: 1, pause_mora: null }] });
    if (u.pathname === '/accent_phrases') { if (/''|^'/.test(q.text)) return res.writeHead(400).end(); return json(q.text.split(/[\/、]/).map(p => ({ moras: moras(p), accent: p.indexOf("'"), pause_mora: null }))); } if (u.pathname === '/synthesis') { e.said.push({ id: +q.speaker, beats: body.accent_phrases.flatMap(p => p.moras.map(m => m.text)).join(''), drop: body.accent_phrases[0].accent }); return res.writeHead(200, { 'content-type': 'audio/wav' }).end(hum(0.5, 100 + +q.speaker)); } res.writeHead(404).end(); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { s.close(); s.closeAllConnections(); }); return Object.assign(e, { url: `http://127.0.0.1:${s.address().port}` });
}
async function open(t, { dir = temp(), ttsUrl = '', ours = ['猫', 'ねこ', 'はい。'] } = {}) {
  const clips = temp(), rec = join(dir, 'recordings'), keys = ours.map(x => voiceKey(x)); mkdirSync(rec, { recursive: true }); if (!readdirSync(rec).length && ours.length) { for (const k of keys) { mkdirSync(join(clips, k[0]), { recursive: true }); writeFileSync(join(clips, k[0], k + '.mp3'), 'ours ' + k); } packVoice(clips, keys, rec); }
  const app = createApp({ dataDir: dir, ttsUrl, voiceFile: null }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); let shut = false; const close = () => { if (shut) return; shut = true; app.server.close(); app.server.closeAllConnections(); try { app.db.close(); } catch {} }; t.after(close);
  const at = `http://127.0.0.1:${app.server.address().port}/api/`; let cookie = ''; const get = path => fetch(at + path, { headers: { cookie } }), a = async (path, body) => { const r = await fetch(at + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body) }), c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; return { status: r.status, ...(await r.json().catch(() => ({}))) }; };
  const o = as('Owner', 'password-1'); if ((await a('signup', o)).status !== 200) await a('login', o); await a('admin/unlock', { key: K('password-1') }); const tts = async (text, role, more = '') => { const r = await get(`tts?${new URLSearchParams({ text, voice: 0, ...(role && { role }) })}${more}`); return { status: r.status, type: r.headers.get('content-type'), own: r.headers.get('kakueki-own'), body: Buffer.from(await r.arrayBuffer()) }; };
  return { app, a, dir, close, tts, get, voice: (b, f = FILE) => a('admin/lesson-voice', { file: f, text: TEXT, ...b }), look: (f = FILE) => a('admin/lesson-voice?file=' + f), save: async (text = TEXT, f = FILE) => { const g = await a('admin/lesson?file=' + f); return a('admin/lesson', { file: f, text, hash: g.hash, keep: true }); }, done: async () => { for (let i = 0; i < 400; i++) { const l = await a('admin/lesson-voice?file=' + FILE); if (!l.job?.busy) return l; await new Promise(r => setTimeout(r, 20)); } } };
}
const FILE = 'own-abc234.txt', TEXT = `== lesson
id | abc234
level | N5
stop | Kitchen | 台所 | daidokoro
== words
炊飯器|すいはんき|n|rice cooker
猫|ねこ|n|cat
== examples
@ 炊飯器|すいはんき
- {炊飯器[すいはんき]} は どこ です か 。|Where's the rice cooker?
== talk
@ own-abc234 | N5/Kitchen | 台所[だいどころ]で | In the kitchen | offer to help | home-room
お母さん> 手伝[てつだ]って 。|Give me a hand.
ミケ> はい 。|Sure.
? What does she want? | Help | A cat | A nap
`;
test('recordings are made once, in each speaker\'s voice, and only where ours have none', async t => {
  const e = await engine(t), { app, a, save, voice, look, tts, done, dir } = await open(t, { ttsUrl: e.url }); assert.equal((await save()).status, 200); let l = await look(); const state = () => Object.fromEntries(l.lines.map(x => [x.text, x.state])); assert.equal(l.engine, true);
  assert.equal(state()['猫'], 'ours'); assert.equal(state()['はい。'], 'ours'); assert.equal(state()['炊飯器'], 'none'); assert.equal(l.lines.find(x => x.text === '手伝って。').who, 'G'); const due = l.lines.filter(x => x.state === 'none').length; assert.ok(due >= 4); assert.equal((await tts('手伝って。', 'G')).own, null, 'the engine says it for now');
  e.said.length = 0; assert.equal((await voice({ do: 'make' })).total, due); l = await done(); assert.equal(e.said.length, due); assert.ok(l.lines.every(x => ['ours', 'made'].includes(x.state))); assert.equal(e.said.find(x => x.beats.endsWith('ッテ') || x.id === 109)?.id, 109); assert.equal(l.credit, 'VOICEVOX:四国めたん, VOICEVOX:東北イタコ');
  const r = await tts('手伝って。', 'G'); assert.equal(r.own, '1'); assert.ok(measure(r.body)); assert.ok(app.content.said['G|手伝って。']); assert.equal(app.content.stations.find(s => s.own).credit, l.credit); assert.equal((await tts('猫')).body.toString(), 'ours ' + voiceKey('猫'));
  e.said.length = 0; assert.equal((await voice({ do: 'make' })).total, 0, 'nothing is made twice'); await done(); assert.equal(e.said.length, 0); assert.ok(readdirSync(join(dir, 'lessons-voice/abc234')).length > due); assert.equal((await a('admin/lesson-clip?file=' + FILE + '&key=../../x')).status, 404);
  // Only the sentence that changed is made again.
  const next = TEXT.replace('は どこ です か', 'は あそこ です'); await save(next); assert.equal((await voice({ do: 'make', text: next })).total, 1); await done();
});
test('stopping keeps what\'s finished, and carrying on makes only the rest', async t => {
  const e = await engine(t), { save, voice, done } = await open(t, { ttsUrl: e.url }); await save(); e.slow = 25; const { total } = await voice({ do: 'make' }); assert.equal((await voice({ do: 'make' })).status, 409); while (!e.said.length) await new Promise(r => setTimeout(r, 5)); const s = await voice({ do: 'stop' }); assert.equal(s.busy, false); assert.ok(s.done >= 1 && s.done < total, JSON.stringify(s)); e.slow = 0; assert.equal((await voice({ do: 'make' })).total, total - s.done); await done();
  e.off = true; const next = TEXT.replaceAll('炊飯器', '冷蔵庫').replaceAll('すいはんき', 'れいぞうこ'); await new Promise(r => setTimeout(r, 10)); await save(next); const r = await voice({ do: 'make', text: next }); if (r.status === 200) { const l = await done(); assert.match(l.job.error, /stopped answering/); } else assert.equal(r.status, 503);
});
test('a wrong reading, its melody and the speaker can be put right, one line at a time', async t => {
  const e = await engine(t), { a, save, voice, look, done, tts } = await open(t, { ttsUrl: e.url }); await save(); await voice({ do: 'make' }); let l = await done(); const k = l.lines.find(x => x.text === '炊飯器').key, at = l => l.lines.find(x => x.key === k), one = at(l).stamp;
  const m = await a('admin/lesson-voice-look', { file: FILE, text: TEXT, key: k }); assert.deepEqual(m.phrases[0].beats, [...'スイハンキ']); assert.ok(m.speakers.find(s => s.id === 'T').names.includes('Mei'));
  e.said.length = 0; l = await voice({ do: 'fix', key: k, kana: 'スイハ\'ンキ', with: 'T' }); assert.equal(l.status, 200, JSON.stringify(l)); assert.deepEqual(e.said, [{ id: 8, beats: 'スイハンキ', drop: 3 }]); assert.equal(at(l).kana, 'スイハ\'ンキ'); assert.notEqual(at(l).stamp, one, 'the app knows to fetch it again'); assert.equal(at(l).state, 'made');
  assert.equal((await voice({ do: 'fix', key: k, kana: '\'\'' })).status, 422); assert.equal(at(await look()).kana, 'スイハ\'ンキ', 'a bad try changes nothing'); assert.equal((await voice({ do: 'fix', key: k, kana: '<b>' })).status, 400); assert.equal((await voice({ do: 'fix', key: k, with: 'constructor' })).status, 400); assert.equal((await voice({ do: 'fix', key: voiceKey('猫') })).status, 400, 'ours stay ours');
  await voice({ do: 'cast', who: 'G', with: 'P' }); l = await look(); assert.equal(l.lines.find(x => x.who === 'G').state, 'old'); e.said.length = 0; await voice({ do: 'make' }); await done(); assert.deepEqual(e.said.map(x => x.id), [16]); assert.ok((await tts('手伝って。', 'G')).own);
});
test('recordings travel with a shared lesson, and a stranger\'s are checked', async t => {
  const e = await engine(t), one = await open(t, { ttsUrl: e.url }); await one.save(); await one.voice({ do: 'make' }); await one.done(); const p = await one.a('admin/lesson-voice?pack=1&file=' + FILE); assert.match(p.credit, /^VOICEVOX:/); assert.ok(p.lines.length >= 4);
  const two = await open(t); assert.equal((await two.look()).status, 422); await two.save(); let l = await two.look(); assert.equal(l.engine, false); assert.equal((await two.voice({ do: 'make' })).status, 503); for (const clip of p.lines) assert.equal((await two.voice({ do: 'take', clip })).status, 200); await two.voice({ do: 'done' }); l = await two.look(); assert.ok(l.lines.every(x => ['ours', 'made'].includes(x.state))); assert.ok((await two.tts('炊飯器')).own); assert.equal(l.credit, p.credit);
  const c = p.lines[0], b64 = b => b.toString('base64'), bad = [{ ...c, text: '知らない' }, { ...c, with: '__proto__' }, { ...c, who: 'constructor' }, { ...c, data: b64(Buffer.from('<svg onload=alert(1)>'.repeat(20))) }, { ...c, data: b64(Buffer.concat([hum(0.3), Buffer.from('<script>')])) }, { ...c, data: b64(hum(30)) }, { ...c, data: b64(hum(0.01)) }, { ...c, data: 'A'.repeat(2.2e6).slice(0, 1.9e6) + '*' }, { ...c, data: 5 }, { ...c, kana: '<b>' }, null]; for (const clip of bad) assert.equal((await two.voice({ do: 'take', clip })).status, 400, JSON.stringify(clip)?.slice(0, 80));
  // A line the course already has can't be replaced by a lesson someone sent.
  assert.ok((await two.voice({ do: 'take', clip: { text: '猫', who: 'n', with: 'n', data: b64(hum(0.4)) } })).had); assert.equal((await two.tts('猫')).body.toString(), 'ours ' + voiceKey('猫'));
});
test('a changed sentence in one of our lessons can have a recording too', async t => {
  const e = await engine(t), { a, voice, save, look, tts } = await open(t, { ttsUrl: e.url }), f = 'examples-n5.txt', g = await a('admin/lesson?file=' + f), text = g.text.replace('{私[わたし]} は マイク です 。', '{私[わたし]} は ミケ です 。'); assert.notEqual(text, g.text); assert.equal((await save(text, f)).status, 200);
  let l = await look(f); assert.deepEqual(l.lines.map(x => x.text), ['私はミケです。']); assert.equal((await voice({ do: 'make' }, f)).total, 1); for (let i = 0; i < 200 && (l = await look(f)).job?.busy; i++) await new Promise(r => setTimeout(r, 20)); assert.equal(l.lines[0].state, 'made'); assert.ok((await tts('私はミケです。')).own); await a('admin/lesson', { file: f, do: 'reset' }); assert.deepEqual((await look(f)).lines, []);
});
test('sounds are measured exactly', async () => {
  const w = hum(0.5); assert.deepEqual(measure(w), { type: 'wav', ms: 500 }); assert.deepEqual(measure(louder(w)), { type: 'wav', ms: 500 }); let top = 0; const x = louder(w); for (let i = 44; i < x.length; i += 2) top = Math.max(top, Math.abs(x.readInt16LE(i))); assert.ok(top > 17000 && top <= 0.7 * 32768); assert.equal(measure(w.subarray(0, -2)), null); assert.equal(measure(Buffer.alloc(500)), null); const m = await toMp3(w); if (m) { const r = measure(m); assert.equal(r.type, 'mp3'); assert.ok(r.ms > 480 && r.ms < 700, String(r.ms)); assert.equal(measure(Buffer.concat([m, Buffer.from('TAG')])), null); } assert.equal(await toMp3(w, 'no-such-program'), null);
  assert.deepEqual(linesOf({ items: [{ word: 'tea', examples: [] }] }), []); void readFileSync;
});
test('a connection the voice program drops doesn\'t cost a line', async t => {
  const e = await engine(t), s = await open(t, { ttsUrl: e.url }); await s.save(); e.drop = true; await s.voice({ do: 'make' }); const l = await s.done(); assert.equal(e.dropped, true); assert.equal(l.job.failed, 0); assert.ok(l.job.done > 0); assert.ok(l.lines.every(x => x.state !== 'none'));
});
