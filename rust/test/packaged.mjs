// Opens a finished app, as it's given to people: node rust/test/packaged.mjs --app <program> [--portable <its data folder>] [--old]
// --old puts an older version's progress where the Electron app kept it, and expects the app to ask, copy it and leave it alone. Real apps have no test door, so this looks at what they do from outside.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { freePort, mind, presser, until, wait } from './drive.mjs';

const { values: o } = parseArgs({ options: { app: { type: 'string' }, portable: { type: 'string' }, old: { type: 'boolean' } } }), exe = resolve(o.app), ok = t => console.log('ok  ' + t), win = process.platform === 'win32', mac = process.platform === 'darwin';
if (mac) { assert.match(execFileSync('/usr/bin/codesign', ['-d', '--entitlements', '-', exe], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }), /device\.audio-input/); for (const k of ['Microphone', 'LocalNetwork', 'DownloadsFolder']) assert.match(execFileSync('/usr/bin/plutil', ['-extract', `NS${k}UsageDescription`, 'raw', join(dirname(exe), '../Info.plist')], { encoding: 'utf8' }), /Kakueki|Say this/); console.log('ok  macOS may let it use the microphone, and each question says why'); }
if (!o.portable) assert.ok(process.env.CI, 'The installed app keeps its data in this computer\'s own folders, so this is only for a computer of its own.');
const temp = mkdtempSync(join(tmpdir(), 'kakueki-pack-')), user = win ? process.env.APPDATA : mac ? join(temp, 'Library/Application Support') : temp, env = { ...process.env, ...(!win && { HOME: temp, XDG_DATA_HOME: '', XDG_CONFIG_HOME: '' }) }; if (!win) { delete env.XDG_DATA_HOME; delete env.XDG_CONFIG_HOME; }
const home = o.portable ? resolve(o.portable) : win || mac ? join(user, 'app.kakueki.desktop') : join(temp, '.local/share/app.kakueki.desktop'), old = win || mac ? join(user, 'Kakueki') : join(temp, '.config/Kakueki'); assert.ok(!existsSync(home), 'This has been used before: ' + home); let kid, hand, said = '';
try {
  let was; if (o.old) { mkdirSync(join(old, 'data'), { recursive: true }); const port = await freePort(), n = mind(spawn(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), '../../server/index.js')], { stdio: 'ignore', env: { ...process.env, HOST: '127.0.0.1', PORT: port, DATA_DIR: join(old, 'data') } })); await until('the older server', () => fetch(`http://127.0.0.1:${port}/api/status`).then(r => r.ok)); n.kill('SIGKILL'); await new Promise(r => n.once('exit', r)); writeFileSync(join(old, 'desktop.json'), JSON.stringify({ port })); was = readFileSync(join(old, 'data/kakueki.db')); }
  kid = mind(spawn(exe, [], { stdio: ['ignore', 'pipe', 'pipe'], env })); let code = null; kid.on('exit', c => { code = c; }); for (const s of [kid.stdout, kid.stderr]) s.on('data', d => { said = (said + d).slice(-3000); }); if (o.old) hand = presser(kid.pid);
  const port = await until('its address', () => { assert.equal(code, null, 'it stopped'); return existsSync(join(home, 'desktop.json')) && JSON.parse(readFileSync(join(home, 'desktop.json'), 'utf8')).port; }, 60000); hand?.stop();
  const s = await until('its server', () => fetch(`http://127.0.0.1:${port}/api/status`).then(r => r.json())); assert.equal(s.needsSetup, true); const page = await fetch(`http://127.0.0.1:${port}/app.js`); assert.ok(page.ok && (await page.text()).length > 1000); ok('it opens, and its pages are inside it');
  await wait(4000); assert.equal(code, null, 'it stopped'); if (!mac) assert.ok(readdirSync(join(home, 'web')).length); ok('its window has a web engine'); assert.ok(existsSync(join(home, 'data/kakueki.db'))); ok('everything is kept in ' + (o.portable ? 'the folder beside it' : 'its own data folder'));
  if (o.old) { assert.ok(hand.pressed(), 'it didn\'t say anything'); assert.equal(JSON.parse(readFileSync(join(home, 'desktop.json'), 'utf8')).carried, true); assert.ok(readFileSync(join(old, 'data/kakueki.db')).equals(was)); ok('it said that it copied the older version\'s progress, which is still there'); }
} catch (e) { console.error('\nFAILED: ' + e.stack + '\n' + said + (hand?.said() || '')); process.exitCode = 1; }
finally { hand?.stop(); kid?.kill('SIGKILL'); await wait(1000); for (const d of [temp, ...(o.portable ? [home] : [])]) try { rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch {} process.exit(); }
