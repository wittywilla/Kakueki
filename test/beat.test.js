import test from 'node:test'; import assert from 'node:assert/strict'; import { fixed, keep, oneBeat, plan, spelled } from '../server/beat.js'; import { letter } from '../client/text.js';
const wav = n => { const b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(24000, 24); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(1000, 44 + i * 2); return b; };
const q = (...m) => ({ prePhonemeLength: 0.1, speedScale: 1, accent_phrases: [{ moras: m.map(text => ({ text, vowel_length: 0.1, pitch: 5.7 })) }] });
test('は and へ as letters are not the particles', () => { assert.deepEqual(['は', 'へ', 'か', 'ハ'].map(letter), ['ハ', 'ヘ', 'か', 'ハ']); });
test('words that start with は or へ are spelled out, and particles are left alone', () => {
  assert.equal(spelled('はち'), 'ハち'); assert.equal(spelled('はは'), 'ハハ'); assert.equal(spelled('へいき'), 'ヘイキ'); assert.equal(spelled('ふこうへいだ'), 'ふコウヘイだ');
  for (const t of ['は', 'へ', 'こんにちは', 'では', '私は学生です', '駅へ行く', '猫']) assert.equal(spelled(t), t);
});
test('a plan is swapped only when the engine had it wrong', async () => {
  const ask = said => async (_, { text }) => ({ json: async () => said[text] }), bad = await plan(ask({ はち: q('ワ', 'チ'), ハち: q('ハ', 'チ') }), 2, 'はち'), good = await plan(ask({ はい: q('ハ', 'イ'), ハい: q('ハ', 'イ', '!') }), 2, 'はい');
  assert.equal(bad.accent_phrases[0].moras[0].text, 'ハ'); assert.ok(fixed.has(bad)); assert.equal(good.accent_phrases[0].moras.length, 2); assert.ok(!fixed.has(good));
});
test('one beat is said inside a longer sound, and only that beat is kept', async () => {
  const asked = [], ask = async (path, query) => { asked.push(query.text); return path === '/synthesis' ? { arrayBuffer: async () => wav(24000) } : { json: async () => q('カ', 'テ', 'モ').accent_phrases }; };
  const out = await oneBeat(ask, 2, '蚊', q('カ')); assert.equal(asked[0], "カ'テモ"); assert.equal((out.length - 44) / 48000, 0.4); assert.equal(out.readUInt32LE(40), out.length - 44);
  assert.equal(await oneBeat(ask, 2, '猫', q('ネ', 'コ')), null); await oneBeat(ask, 2, 'ヘ', q('エ')); assert.equal(asked.at(-1), undefined); assert.ok(asked.includes("ヘ'テモ"));
});
test('a kept sound fades out', () => { const w = keep(wav(24000), 0.5); assert.equal(w.readInt16LE(44), 1000); assert.ok(w.readInt16LE(44 + 2 * 11990) < 20); assert.equal(w.readInt16LE(w.length - 2), 0); });
