// Starts the optional voice engines when their files are in voice/, or were downloaded from the server page, and stops them with the server.
// The VOICEVOX engine speaks: its folder goes in voice/ or voice/voicevox/. voice/whisper/*.bin plus whisper.cpp's whisper-server listens. Both answer only on this computer.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, accessSync, constants } from 'node:fs';
import { join, delimiter } from 'node:path';

const win = process.platform === 'win32', runs = f => { try { accessSync(f, win ? constants.F_OK : constants.X_OK); return true; } catch { return false; } };
// The speech download holds a whisper-server for every system, each in its own folder.
const here = { darwin: 'mac', win32: 'windows-x64' }[process.platform] || `${process.platform}-${process.arch}`;
// A Mac marks what a browser downloads, and stops every program and library in a marked folder one by one. Starting one would only set off a row of warnings, so those wait.
const isHeld = f => { if (process.platform !== 'darwin') return false; const r = spawnSync('/usr/bin/xattr', ['-p', 'com.apple.quarantine', f], { encoding: 'utf8' }); return r.status === 0 && !(parseInt(r.stdout, 16) & 0x40); };
// Looks in each folder in turn. held lists anything macOS would stop.
export function findAll(dirs, path, blocked = isHeld) {
  const held = [], out = { tts: undefined, stt: undefined };
  for (const d of dirs) { const e = findEngines(d, path); for (const k of ['tts', 'stt']) if (!out[k] && e[k]) { if (blocked(e[k].cmd)) held.push(e[k].name); else out[k] = e[k]; } }
  return { ...out, held: held.filter(n => n !== out.tts?.name && n !== out.stt?.name) };
}
export function findEngines(dir, path = process.env.PATH || '') {
  const ls = d => (existsSync(d) ? readdirSync(d) : []), vv = join(dir, 'voicevox'), wh = [join(dir, 'whisper'), join(dir, 'speech/whisper')].find(existsSync) || join(dir, 'whisper'), got = join(dir, 'voices'), exe = n => n + (win ? '.exe' : '');
  const run = [vv, ...ls(vv).map(d => join(vv, d)), ...ls(got).map(d => join(got, d)), ...ls(dir).map(d => join(dir, d))].map(d => join(d, exe('run'))).find(runs), model = ls(wh).filter(f => f.endsWith('.bin')).map(f => join(wh, f))[0];
  const listen = model && [wh, join(wh, here), ...path.split(delimiter), '/opt/homebrew/bin', '/usr/local/bin'].filter(Boolean).map(d => join(d, exe('whisper-server'))).find(runs);
  return { tts: run && { cmd: run, args: ['--host', '127.0.0.1', '--port', '50021'], url: 'http://127.0.0.1:50021', check: '/version', name: 'Natural voice (VOICEVOX)' }, stt: listen && { cmd: listen, args: ['-m', model, '-l', 'ja', '--host', '127.0.0.1', '--port', '8090'], url: 'http://127.0.0.1:8090', check: '/', name: 'Speech recognition (whisper.cpp)' } };
}
const up = async e => { try { return (await fetch(e.url + e.check, { signal: AbortSignal.timeout(800) })).ok; } catch { return false; } };
export async function startEngines({ tts, stt }, log = console.log) {
  const kids = [], stop = () => { for (const k of kids.splice(0)) k.kill(); };
  for (const e of [tts, stt]) {
    if (!e || await up(e)) continue; // one is already running, so share it
    const kid = spawn(e.cmd, e.args, { stdio: 'ignore' }); kids.push(kid); let gone = false;
    kid.on('error', x => { gone = true; log(`${e.name} could not start: ${x.message}`); }); kid.on('exit', c => { gone = true; if (kids.includes(kid)) log(`${e.name} stopped (${c}). Kakueki carries on without it.`); });
    (async () => { for (let i = 0; i < 120 && !gone; i++) { if (await up(e)) return log(`${e.name} is ready.`); await new Promise(r => setTimeout(r, 1000)); } })();
  }
  process.once('exit', stop); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(s, () => { stop(); process.exit(0); });
  return stop;
}
