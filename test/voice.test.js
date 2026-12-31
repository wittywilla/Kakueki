import test from 'node:test'; import assert from 'node:assert/strict'; import { createServer } from 'node:http'; import { mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { createVoice } from '../server/voice.js';
test('voice services: speech is cached, accents are passed on, recordings are recognised', async t => {
  const seen = [], fake = createServer(async (q, r) => { const b = []; for await (const c of q) b.push(c); seen.push([q.url, Buffer.concat(b).toString('latin1')]); const p = q.url.split('?')[0];
    if (p === '/synthesis') return r.end('WAV'); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(p === '/speakers' ? [{ name: 'A', styles: [{ name: 'ノーマル', id: 7 }] }] : p === '/accent_phrases' ? ['exact'] : p === '/inference' ? { text: ' こんにちは\n' } : { accent_phrases: ['guess'], speedScale: 1 })); });
  await new Promise(r => fake.listen(0, '127.0.0.1', r)); const dataDir = mkdtempSync(join(tmpdir(), 'kk-')); t.after(() => { fake.close(); fake.closeAllConnections(); rmSync(dataDir, { recursive: true }); });
  const u = `http://127.0.0.1:${fake.address().port}`, v = createVoice({ ttsUrl: u, sttUrl: u, dataDir }), ask = { text: '箸が', kana: "ハ'シガ", voice: 99, speed: 0.9 };
  assert.equal((await v.speak(ask)).body.toString(), 'WAV'); const n = seen.length; await v.speak(ask); assert.equal(seen.length, n, 'second time comes from the cache');
  const sent = JSON.parse(seen.find(s => s[0].startsWith('/synthesis?speaker=7'))[1]); assert.deepEqual(sent, { accent_phrases: ['exact'], speedScale: 0.9 });
  assert.equal(await v.listen(Buffer.from('x')), 'こんにちは'); assert.match(seen.at(-1)[1], /name="language"\r\n\r\nja/);
  await assert.rejects(createVoice({ ttsUrl: '', sttUrl: '', dataDir }).speak(ask), { status: 503 });
});
test('voices that need permission are left out, and the rest carry the credit they ask for', async t => {
  const st = id => [{ name: 'ノーマル', id }], fake = createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify([{ name: 'もち子さん', speaker_uuid: '9f3ee141-26ad-437e-97bd-d22298d02ad2', styles: st(20) }, { name: 'ずんだもん', speaker_uuid: '388f246b-8c41-4ac1-8e2d-5d79f3ff56d9', styles: st(3) }, { name: '里石ユカ', speaker_uuid: 'cc7baa71-6c74-4399-803b-b60576176a08', styles: st(126) }])); });
  await new Promise(r => fake.listen(0, '127.0.0.1', r)); t.after(() => { fake.close(); fake.closeAllConnections(); });
  const v = createVoice({ ttsUrl: `http://127.0.0.1:${fake.address().port}`, sttUrl: '', dataDir: tmpdir() });
  assert.deepEqual((await v.list()).map(x => x.credit), ['VOICEVOX:ずんだもん', 'VOICEVOX:里石ユカ（つぼみ）']);
});
