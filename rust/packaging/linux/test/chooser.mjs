// Saves a file from a shut-in package the way a person does: the system's own "Save" box opens, and someone presses Save. Then the file has to be in the home folder, where the app itself can't look.
// node rust/packaging/linux/test/chooser.mjs --app <test build, in its Flatpak or Snap> --home <folder the sandbox can reach> [--lite]
// Needs xdotool, xdg-desktop-portal and its GTK part. Only for a computer nobody is using, because it presses keys.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { launch, signUp, until, wait } from '../../../test/drive.mjs';

const { values: o } = parseArgs({ options: { app: { type: 'string' }, home: { type: 'string' }, lite: { type: 'boolean' } } }), top = mkdtempSync(join(o.home, 'kakueki-chooser-')), home = join(top, 'app'), name = `kakueki-chooser-${process.pid}.txt`; mkdirSync(home); let a, server;
const x = (...args) => { try { return execFileSync('xdotool', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n').filter(Boolean); } catch { return []; } }, windows = () => x('search', '--onlyvisible', '--name', '.');
// Everywhere a person might find it, and not the app's own folders.
const find = (dir, deep = 2) => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isFile() && e.name === name ? [join(dir, e.name)] : e.isDirectory() && deep && !/^(\.|snap$|kakueki-tests$|node_modules$|work$|actions-runner$)/.test(e.name) ? find(join(dir, e.name), deep - 1) : []);
process.env.KAKUEKI_TEST_CHOOSER = '1';
try {
  if (o.lite) {
    const lite = await import('../../../lite/test/app.mjs'), port = await lite.freePort(); mkdirSync(join(top, 'server')); server = await lite.kakueki(join(top, 'server'), port);
    a = await lite.launch(o.app, home); await a.see('needs a Kakueki server'); await a.connect(`localhost:${port}`); await a.click('Open Kakueki'); await a.see('Create account', 20000);
  } else { a = await launch(o.app, home); await signUp(a); }
  const before = new Set(windows()); await a.js(`(()=>{const l=document.createElement('a');l.download=${JSON.stringify(name)};l.href='data:text/plain,hello';document.body.append(l);l.click()})()`);
  const box = await until('the system\'s "Save" box', () => windows().find(w => !before.has(w)), 30000); await wait(1500); assert.deepEqual(find(homedir()), [], 'It was saved before anyone said where.');
  x('windowfocus', box); await wait(300); x('key', 'Return'); const [at] = await until('the saved file', () => { const f = find(homedir()); return f.length && f; }, 20000);
  await until('what is in it', () => readFileSync(at, 'utf8') === 'hello'); rmSync(at); console.log('ok  a file goes where the person says, through the system\'s "Save" box');
} catch (e) { console.error('FAILED: ' + e.stack + '\n' + (a?.said() || '')); process.exitCode = 1; }
finally { a?.kill(); await server?.stop(); await wait(300); rmSync(top, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); process.exit(); }
