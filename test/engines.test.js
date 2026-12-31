import test from 'node:test'; import assert from 'node:assert/strict'; import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { tmpdir } from 'node:os';
import { findEngines } from '../server/engines.js';
test('voice engines are found only when their files are there', () => {
  const d = mkdtempSync(join(tmpdir(), 'kk-voice-')), none = findEngines(d, ''); assert.ok(!none.tts && !none.stt); const x = process.platform === 'win32' ? '.exe' : '';
  mkdirSync(join(d, 'voicevox/macos-arm64'), { recursive: true }); writeFileSync(join(d, 'voicevox/macos-arm64/run' + x), '', { mode: 0o755 }); mkdirSync(join(d, 'whisper')); writeFileSync(join(d, 'whisper/m.bin'), ''); writeFileSync(join(d, 'whisper/whisper-server' + x), '', { mode: 0o755 });
  const e = findEngines(d, ''); assert.ok(e.tts.cmd.includes('macos-arm64')); assert.ok(e.stt.args.includes(join(d, 'whisper/m.bin'))); assert.ok([...e.tts.args, ...e.stt.args].includes('127.0.0.1'));
});
test('the release downloads work when dropped straight into voice/', () => {
  const d = mkdtempSync(join(tmpdir(), 'kk-voice-')), x = process.platform === 'win32' ? '.exe' : '', sys = { darwin: 'mac', win32: 'windows-x64' }[process.platform] || `${process.platform}-${process.arch}`;
  mkdirSync(join(d, 'linux-cpu-x64')); writeFileSync(join(d, 'linux-cpu-x64/run' + x), '', { mode: 0o755 }); for (const s of [sys, 'other']) { mkdirSync(join(d, 'whisper', s), { recursive: true }); writeFileSync(join(d, 'whisper', s, 'whisper-server' + x), '', { mode: 0o755 }); } writeFileSync(join(d, 'whisper/m.bin'), '');
  const e = findEngines(d, ''); assert.equal(e.tts.cmd, join(d, 'linux-cpu-x64/run' + x)); assert.equal(e.stt.cmd, join(d, 'whisper', sys, 'whisper-server' + x));
});
